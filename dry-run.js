const vscode = require('vscode');
const os = require('os');
const path = require('path');
const { requireCli } = require('./cli');
const { targetCeremony } = require('./ceremony');

const MODES = {
    // Answers its own prompts, a quick check that the ceremony runs end to
    // end.
    headless: { name: 'Dry run', args: [] },
    // The person answers every prompt.
    tui: { name: 'Interactive dry run', args: ['--frontend', 'tui'] },
};

// Dry runs write their transcript and the ceremony's outputs here, not beside
// the ceremony: mock keys and certificates must not land in the repository.
// The run prints its directory when it ends.
const OUTPUT_DIR = path.join(os.tmpdir(), 'rite-dry-runs');

/**
 * Runs `rite run --dry-run` on the ceremony as a task, whose terminal stays
 * open after the run so its output can be read. The file is saved first: the
 * run reads it from disk.
 */
async function dryRun(uri, mode) {
    const document = await targetCeremony(uri);
    if (!document) {
        return;
    }
    const cli = await requireCli();
    if (!cli) {
        return;
    }
    if (document.isDirty && !(await document.save())) {
        return;
    }
    const fileName = document.fileName;
    const { name, args } = MODES[mode];
    const task = new vscode.Task(
        { type: 'rite', file: fileName, mode },
        vscode.workspace.getWorkspaceFolder(document.uri) ?? vscode.TaskScope.Workspace,
        `${name} ${path.basename(fileName)}`,
        'rite',
        new vscode.ProcessExecution(
            cli,
            ['run', '--dry-run', '--output', OUTPUT_DIR, ...args, fileName],
            { cwd: path.dirname(fileName) }
        )
    );
    task.presentationOptions = {
        reveal: vscode.TaskRevealKind.Always,
        focus: true,
        panel: vscode.TaskPanelKind.Dedicated,
        clear: true,
    };
    try {
        await vscode.tasks.executeTask(task);
    } catch (error) {
        vscode.window.showErrorMessage(`Rite: the dry run could not start: ${error.message}`);
    }
}

function register(context) {
    context.subscriptions.push(
        vscode.commands.registerCommand('rite.dryRun', (uri) => dryRun(uri, 'headless')),
        vscode.commands.registerCommand('rite.dryRunInteractively', (uri) => dryRun(uri, 'tui'))
    );
}

module.exports = { register };
