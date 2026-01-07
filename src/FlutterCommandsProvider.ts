import * as vscode from 'vscode';

type FlutterTreeItem = FlutterCommandGroup | FlutterCommandItem | InfoItem;

export class FlutterCommandsProvider implements vscode.TreeDataProvider<FlutterTreeItem> {
  private readonly _onDidChangeTreeData = new vscode.EventEmitter<FlutterTreeItem | undefined | void>();

  readonly onDidChangeTreeData = this._onDidChangeTreeData.event;

  private detectionCompleted = false;
  private isFlutterWorkspace = false;
  private supportsAndroid = false;
  private supportsIos = false;
  private supportsWeb = false;
  private flutterProjectRoot: vscode.Uri | undefined;

  constructor() {
    void this.detectFlutterProjects();
  }

  getTreeItem(element: FlutterTreeItem): vscode.TreeItem {
    return element;
  }

  getChildren(element?: FlutterTreeItem): Thenable<FlutterTreeItem[]> {
    if (element instanceof FlutterCommandGroup) {
      return Promise.resolve(element.children);
    }

    if (!this.detectionCompleted) {
      return Promise.resolve([
        new InfoItem('Detecting Flutter projects...'),
      ]);
    }

    if (!this.isFlutterWorkspace) {
      return Promise.resolve([
        new InfoItem('No Flutter project detected in this workspace'),
      ]);
    }

    const items: FlutterTreeItem[] = [];

    const buildChildren: FlutterCommandItem[] = [];

    buildChildren.push(
      new FlutterCommandItem('Flutter Build (default)', 'flutter build', this.flutterProjectRoot),
    );

    if (this.supportsAndroid) {
      buildChildren.push(
        new FlutterCommandItem('Flutter Build APK (Android)', 'flutter build apk', this.flutterProjectRoot),
        new FlutterCommandItem('Flutter Build AppBundle (AAB)', 'flutter build appbundle', this.flutterProjectRoot),
      );
    }

    if (this.supportsIos) {
      buildChildren.push(
        new FlutterCommandItem('Flutter Build iOS', 'flutter build ios', this.flutterProjectRoot),
      );
    }

    if (this.supportsWeb) {
      buildChildren.push(
        new FlutterCommandItem('Flutter Build Web', 'flutter build web', this.flutterProjectRoot),
      );
    }

    const toolsChildren: FlutterCommandItem[] = [
      new FlutterCommandItem('Flutter Pub Get', 'flutter pub get', this.flutterProjectRoot),
      new FlutterCommandItem('Flutter Doctor', 'flutter doctor', this.flutterProjectRoot),
    ];

    const cleanChildren: FlutterCommandItem[] = [
      new FlutterCommandItem('Flutter Clean', 'flutter clean', this.flutterProjectRoot),
    ];

    items.push(
      new FlutterCommandGroup('Build', buildChildren, 'wrench'),
      new FlutterCommandGroup('Tools', toolsChildren, 'tools'),
      new FlutterCommandGroup('Clean', cleanChildren, 'trash'),
    );

    return Promise.resolve(items);
  }

  private async detectFlutterProjects(): Promise<void> {
    const workspaceFolders = vscode.workspace.workspaceFolders;

    if (!workspaceFolders || workspaceFolders.length === 0) {
      this.detectionCompleted = true;
      this._onDidChangeTreeData.fire();
      return;
    }

    try {
      const pubspecUris = await vscode.workspace.findFiles(
        '**/pubspec.yaml',
        '**/{build,.dart_tool,node_modules}/**',
        20,
      );

      for (const uri of pubspecUris) {
        const file = await vscode.workspace.fs.readFile(uri);
        const text = Buffer.from(file).toString('utf8');

        if (!/sdk:\s*flutter/.test(text) && !/flutter\s*:/.test(text)) {
          continue;
        }

        this.isFlutterWorkspace = true;

        const projectRootPath = uri.path.replace(/\/pubspec\.yaml$/, '');
        const projectRoot = uri.with({ path: projectRootPath });

        if (!this.flutterProjectRoot) {
          this.flutterProjectRoot = projectRoot;
        }

        const hasAndroid = await this.directoryExists(projectRoot, 'android');
        const hasIos = await this.directoryExists(projectRoot, 'ios');
        const hasWeb = await this.directoryExists(projectRoot, 'web');

        if (hasAndroid) {
          this.supportsAndroid = true;
        }

        if (hasIos) {
          this.supportsIos = true;
        }

        if (hasWeb) {
          this.supportsWeb = true;
        }
      }
    } catch (error) {
      // eslint-disable-next-line no-console
      console.error('Error detecting Flutter projects in workspace', error);
    } finally {
      this.detectionCompleted = true;
      this._onDidChangeTreeData.fire();
    }
  }

  private async directoryExists(root: vscode.Uri, segment: string): Promise<boolean> {
    try {
      const stat = await vscode.workspace.fs.stat(vscode.Uri.joinPath(root, segment));
      return stat.type === vscode.FileType.Directory;
    } catch {
      return false;
    }
  }
}

class FlutterCommandGroup extends vscode.TreeItem {
  constructor(
    public readonly label: string,
    public readonly children: FlutterCommandItem[],
    iconId?: string,
  ) {
    super(label, vscode.TreeItemCollapsibleState.Expanded);

    if (iconId) {
      this.iconPath = new vscode.ThemeIcon(iconId);
    }
  }
}

class FlutterCommandItem extends vscode.TreeItem {
  constructor(
    public readonly label: string,
    public readonly commandToRun: string,
    public readonly workingDirectory?: vscode.Uri,
  ) {
    super(label, vscode.TreeItemCollapsibleState.None);

    this.command = {
      command: 'flutter-commands.runCommand',
      title: 'Run Flutter Command',
      arguments: [this.commandToRun, this.workingDirectory],
    };

    this.iconPath = new vscode.ThemeIcon('terminal');
  }
}

class InfoItem extends vscode.TreeItem {
  constructor(message: string) {
    super(message, vscode.TreeItemCollapsibleState.None);
    this.contextValue = 'info';
  }
}