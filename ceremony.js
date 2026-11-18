const vscode = require('vscode');

function isCeremony(document) {
    return document.uri.scheme === 'file' && document.fileName.endsWith('.rite.yaml');
}

/**
 * The ceremony a command acts on: the file it was invoked on from a menu,
 * else the active editor's. Undefined, after saying so, when that is not a
 * ceremony file.
 */
async function targetCeremony(uri) {
    const document = uri
        ? await vscode.workspace.openTextDocument(uri)
        : vscode.window.activeTextEditor?.document;
    if (document && isCeremony(document)) {
        return document;
    }
    vscode.window.showInformationMessage('Rite: open a .rite.yaml file first.');
    return undefined;
}

module.exports = { isCeremony, targetCeremony };
