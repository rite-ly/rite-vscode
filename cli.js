const vscode = require('vscode');
const { execFile } = require('child_process');

const MIN_VERSION = [0, 9, 0];
const INSTALL_URL = 'https://github.com/rite-ly/rite#installation';

// The last version check, kept while the path stays the same and the check
// found a usable CLI.
let checked;

function configuredPath() {
    return vscode.workspace.getConfiguration('rite').get('cli.path') || 'rite';
}

function readVersion(cli) {
    return new Promise((resolve) => {
        execFile(cli, ['--version'], { timeout: 10000 }, (error, stdout) => {
            if (error) {
                resolve({ error });
                return;
            }
            const match = /(\d+)\.(\d+)\.(\d+)(-\S+)?/.exec(stdout);
            resolve({
                version: match && {
                    text: match[0],
                    parts: match.slice(1, 4).map(Number),
                    preRelease: Boolean(match[4]),
                },
            });
        });
    });
}

/** A pre-release of the minimum, such as 0.9.0-rc.1, may predate what it needs. */
function isOlder({ parts, preRelease }, than) {
    for (let i = 0; i < than.length; i++) {
        if (parts[i] !== than[i]) {
            return parts[i] < than[i];
        }
    }
    return preRelease;
}

function problem(cli, { error, version }) {
    const configured = cli !== 'rite';
    if (error?.code === 'ENOENT') {
        return configured
            ? `rite.cli.path is set to "${cli}", which does not exist.`
            : 'The rite command line is not installed, or not on PATH.';
    }
    if (error) {
        return `"${cli} --version" failed: ${error.message}`;
    }
    if (!version) {
        return `"${cli} --version" does not print a version.`;
    }
    if (isOlder(version, MIN_VERSION)) {
        return `This needs rite ${MIN_VERSION.join('.')} or newer, and "${cli}" is ${version.text}.`;
    }
    return undefined;
}

async function notify(message, missing) {
    const brew = missing ? 'brew install rite-ly/tap/rite' : 'brew upgrade rite';
    const install = missing ? 'How to Install' : 'How to Upgrade';
    const copy = 'Copy Homebrew Command';
    const choice = await vscode.window.showWarningMessage(
        `Rite: the script preview and the dry run use the rite command line. ${message}`,
        install,
        copy
    );
    if (choice === install) {
        vscode.env.openExternal(vscode.Uri.parse(INSTALL_URL));
    } else if (choice === copy) {
        await vscode.env.clipboard.writeText(brew);
        vscode.window.showInformationMessage(`Rite: copied "${brew}".`);
    }
}

/**
 * The rite command line to run, or undefined after telling the user why
 * there is none. A missing or old CLI is checked again on the next call, so
 * an install takes effect without a reload.
 */
async function requireCli() {
    const cli = configuredPath();
    if (checked?.cli !== cli) {
        checked = { cli, result: readVersion(cli) };
    }
    const result = await checked.result;
    const message = problem(cli, result);
    if (!message) {
        return cli;
    }
    checked = undefined;
    notify(message, result.error?.code === 'ENOENT');
    return undefined;
}

module.exports = { requireCli };
