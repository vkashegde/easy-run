import * as vscode from 'vscode';
import { FlutterCommandsProvider } from './FlutterCommandsProvider';

let flutterTerminal: vscode.Terminal | undefined;

export function activate(context: vscode.ExtensionContext) {
  const provider = new FlutterCommandsProvider();

  vscode.window.registerTreeDataProvider('flutterCommandsView', provider);

  const runCommandDisposable = vscode.commands.registerCommand(
    'flutter-commands.runCommand',
    (command: string, workingDirectory?: vscode.Uri) => {
      const terminal = getOrCreateFlutterTerminal(workingDirectory);
      terminal.show();

      const label = `[flutter-commands] Running: ${command}`;
      terminal.sendText('');
      terminal.sendText(`echo "${label.replace(/"/g, '\\"')}"`);
      terminal.sendText(command);
    },
  );

  const onCloseDisposable = vscode.window.onDidCloseTerminal((closed) => {
    if (flutterTerminal && closed === flutterTerminal) {
      flutterTerminal = undefined;
    }
  });

  context.subscriptions.push(runCommandDisposable, onCloseDisposable);
}

function getOrCreateFlutterTerminal(workingDirectory?: vscode.Uri): vscode.Terminal {
  if (!flutterTerminal) {
    const cwd =
      workingDirectory ??
      vscode.workspace.workspaceFolders?.[0]?.uri;

    flutterTerminal = vscode.window.createTerminal({
      name: 'Flutter Commands',
      cwd: cwd?.fsPath,
    });
  }

  return flutterTerminal;
}

export function deactivate(): void {
  if (flutterTerminal) {
    flutterTerminal.dispose();
    flutterTerminal = undefined;
  }
}
