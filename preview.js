const vscode = require('vscode');
const path = require('path');
const { spawn } = require('child_process');
const { requireCli } = require('./cli');
const { isCeremony, targetCeremony } = require('./ceremony');

const DEBOUNCE_MS = 250;
const MAX_ERRORS = 5;

// The rendered script is self-contained: inline styles, images as data URIs,
// no script.
const CSP =
    "<meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; " +
    "style-src 'unsafe-inline'; img-src data:; font-src data:\">";

const EMPTY_PAGE = '<!DOCTYPE html><html><head></head><body></body></html>';

function escapeHtml(text) {
    return text.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
}

/** The error lines of `rite script`, without the file name each starts with. */
function errorLines(stderr, fileName) {
    const lines = stderr.split(/\r?\n/).filter((line) => line.trim());
    const errors = lines.filter((line) => /(^|: )error: /.test(line));
    return (errors.length ? errors : lines).map((line) =>
        line.startsWith(`${fileName}:`) ? line.slice(fileName.length + 1) : line
    );
}

function banner(errors, stale) {
    const count = errors.length === 1 ? '1 error' : `${errors.length} errors`;
    const heading = stale
        ? `The ceremony does not resolve (${count}). The script below is the last one that did.`
        : `The ceremony does not resolve (${count}).`;
    const shown = errors.slice(0, MAX_ERRORS).map((e) => `<li>${escapeHtml(e)}</li>`);
    if (errors.length > MAX_ERRORS) {
        shown.push(`<li>and ${errors.length - MAX_ERRORS} more</li>`);
    }
    return (
        '<div style="position: sticky; top: 0; z-index: 1000; padding: 8px 12px; ' +
        'background: #b3261e; color: #fff; font: 13px system-ui, sans-serif;">' +
        `<strong>${escapeHtml(heading)}</strong>` +
        `<ul style="margin: 4px 0 0; padding-left: 20px;">${shown.join('')}</ul></div>`
    );
}

function page(html, bannerHtml) {
    return html
        .replace(/<head[^>]*>/i, (head) => head + CSP)
        .replace(/<body[^>]*>/i, (body) => body + bannerHtml);
}

/** The one preview panel. It follows the active ceremony editor. */
class Preview {
    constructor(cli, document) {
        this.cli = cli;
        this.panel = vscode.window.createWebviewPanel(
            'rite.scriptPreview',
            'Script Preview',
            { viewColumn: vscode.ViewColumn.Beside, preserveFocus: true },
            { enableScripts: false }
        );
        this.panel.onDidDispose(() => this.dispose());
        this.panel.onDidChangeViewState(() => {
            if (this.panel.visible && this.stale) {
                this.render();
            }
        });
        this.follow(document);
    }

    follow(document) {
        if (!isCeremony(document) || document === this.document) {
            return;
        }
        this.document = document;
        this.lastGood = undefined;
        this.panel.title = `Preview ${path.basename(document.fileName)}`;
        this.render();
    }

    changed(document) {
        if (document !== this.document) {
            return;
        }
        clearTimeout(this.timer);
        this.timer = setTimeout(() => this.render(), DEBOUNCE_MS);
    }

    /** Renders now, or when the panel shows again if it is hidden. */
    render() {
        clearTimeout(this.timer);
        this.stale = !this.panel.visible;
        if (this.stale) {
            return;
        }
        this.child?.kill();
        const document = this.document;
        const fileName = document.fileName;
        const child = spawn(this.cli, ['script', fileName, '--stdin', '-o', '-'], {
            cwd: path.dirname(fileName),
        });
        this.child = child;

        let stdout = '';
        let stderr = '';
        child.stdout.setEncoding('utf8').on('data', (data) => (stdout += data));
        child.stderr.setEncoding('utf8').on('data', (data) => (stderr += data));
        child.on('error', (error) => {
            if (this.child === child) {
                this.child = undefined;
                this.show(this.lastGood, [error.message]);
            }
        });
        child.on('close', (code) => {
            if (this.child !== child) {
                return;
            }
            this.child = undefined;
            if (code === 0) {
                this.lastGood = stdout;
                this.show(stdout, []);
            } else {
                this.show(this.lastGood, errorLines(stderr, fileName));
            }
        });
        // The CLI may exit before it reads the whole buffer.
        child.stdin.on('error', () => {});
        child.stdin.end(document.getText());
    }

    show(html, errors) {
        const bannerHtml = errors.length ? banner(errors, Boolean(html)) : '';
        this.panel.webview.html = page(html ?? EMPTY_PAGE, bannerHtml);
    }

    reveal() {
        this.panel.reveal(vscode.ViewColumn.Beside, true);
    }

    dispose() {
        clearTimeout(this.timer);
        const child = this.child;
        this.child = undefined;
        child?.kill();
        preview = undefined;
    }
}

let preview;

async function showPreview(uri) {
    const document = await targetCeremony(uri);
    if (!document) {
        return;
    }
    const cli = await requireCli();
    if (!cli) {
        return;
    }
    if (preview) {
        preview.cli = cli;
        preview.reveal();
        preview.follow(document);
    } else {
        preview = new Preview(cli, document);
    }
}

async function cliChanged() {
    const cli = preview && (await requireCli());
    if (preview && cli) {
        preview.cli = cli;
        preview.render();
    }
}

function register(context) {
    context.subscriptions.push(
        vscode.commands.registerCommand('rite.showPreviewToSide', showPreview),
        vscode.workspace.onDidChangeConfiguration((event) => {
            if (event.affectsConfiguration('rite.cli.path')) {
                cliChanged();
            }
        }),
        vscode.workspace.onDidChangeTextDocument((event) => preview?.changed(event.document)),
        vscode.window.onDidChangeActiveTextEditor((editor) => {
            if (editor) {
                preview?.follow(editor.document);
            }
        }),
        { dispose: () => preview?.panel.dispose() }
    );
}

module.exports = { register };
