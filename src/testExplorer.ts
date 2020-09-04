import * as vscode from 'vscode';
import * as fs from 'fs';
import * as path from 'path';
import * as glob from 'glob';
import { isUndefined } from 'util';
import { promises } from 'dns';
import * as bdd_funcs from './bdd_funcs';
import { parse } from 'path';
import { SIGVTALRM, POINT_CONVERSION_COMPRESSED } from 'constants';

export class TestItemProvider implements vscode.TreeDataProvider<TestItem> {
	private _items: TestItem[] = [];
	private _onDidChangeTreeData: vscode.EventEmitter<TestItem | undefined> = new vscode.EventEmitter<TestItem | undefined>();
	readonly onDidChangeTreeData: vscode.Event<TestItem | undefined> = this._onDidChangeTreeData.event;
	public term: vscode.Terminal | null= null;
	public view: vscode.TreeView<TestItem> |undefined;
	private action = actionTypes.idle;
	private results = new Map();
	private current_item: TestItem | undefined;
	public replacements = new Map();
	private outputs = new Map();
	private running_scenarios: TestItem[] = [];
	private scenarios_to_run: TestItem[] = [];
	private only_bdd: boolean = false;
	public coms: vscode.Disposable[] =[];
	constructor() {

	}

	private onActiveEditorChanged(): void {
	}

	public state_is_idle(){
		return this.action === actionTypes.idle
	}

	getParent(element: TestItem){
		return element;
	}

	refresh(){
		if(this.state_is_idle()){
			this.scenarios_to_run =[];
			this.running_scenarios =[];
			this.results.clear();
			this.current_item = undefined;
			this._onDidChangeTreeData.fire(this._items[0]);
		}
	}

	public collapseAll(){
	}

	public expandAll(){
	}

	public switch_bdd_filter(){
		if(!this.state_is_idle()){return;}
		this.only_bdd = !this.only_bdd;
		this._onDidChangeTreeData.fire(this._items[0]);
		this.view?.reveal(this._items[0], {select:true, focus:true, expand: false});
	}

	refreshItem(item: TestItem): void {
		this._onDidChangeTreeData.fire(item);
	}

	getTreeItem(element: TestItem): vscode.TreeItem {
		return element;
	}

	getChildren(element?: TestItem): Thenable<TestItem[]> {
		return Promise.resolve(this.getTestItems(element));
	}

	private get_feature_scenarios(src: string, element: TestItem): Thenable<TestItem[]>{

		if(isUndefined(element.fpath)) {return Promise.resolve([]);}
		const uri = vscode.Uri.file(element.fpath);
		return vscode.workspace.openTextDocument(uri).then(doc => {
			var lines_count = doc.lineCount;
			var i = 0;
			var childs: TestItem[] = [];
			for (i = 0; i<lines_count; i++)
			{
				var line = doc.lineAt(i).text.trim();
				if (line.startsWith('Scenario') || line.startsWith('Scenario Outline')){
					var label = line.split(':')[1].trim();
					var label_exec = 'test_' + label;
					var fpath = element.fpath + '::' + label;

					// Replace test name if @scenario decorator is used
					var replacement = this.replacements.get(label);
					if(!isUndefined(replacement)){
						label_exec = replacement;
					}
					// Create Item
					var ti = new TestItem(label, itemTypes.scenario, 0);
					ti.fpath = fpath;
					ti.test_path = bdd_funcs.format_test_path_name(element.test_path + '::'	+ label_exec);

					this.update_test_item_type(ti);
					childs.push(ti);
				}
			}
			return childs;
		});
	}

	private get_features(src: string, element: TestItem): Thenable<TestItem[]>{
		if(isUndefined(element.test_path)) {return Promise.resolve([]);}
		return bdd_funcs.get_doc_from_path(element.test_path).then(document =>{
			var labels: string[] = [];
			var promise_all: Array<Thenable<TestItem[]>> = [];

			var childs: TestItem[] = [];
			// Scenarios bdd.decorator
			var decs : Array<bdd_funcs.Record> =
				bdd_funcs.get_lines_starting(document, ['scenarios'], "(");
			if (decs.length === 0){
				var common_tests: Array<bdd_funcs.Record> =
					bdd_funcs.get_lines_starting(document, ['def test'], "_");
				
				common_tests.forEach(ctest =>{
					if(isUndefined(element.test_path)) {return Promise.resolve([]);}
					var label = ctest.text.split('(')[0].replace('def', '').trim();
					var ti = new TestItem(label, itemTypes.scenario, 0);
					ti.fpath = element.test_path;
					ti.test_path = element.test_path + '::' + label;
			
					this.update_test_item_type(ti);
					childs.push(ti);
				});
				return childs;
			}
			var promise_all_decs: Array<Thenable<TestItem[]>> = [];
			decs.forEach(elem => {
				var p = elem.text;
				if ( p.indexOf('"') >= 0 ){
					p = p.split("\"")[1].replace('./', '/');
				} else if ( p.indexOf('\'') >= 0 ){
					p = p.split("\'")[1].replace('./', '/');
				}

				p = element.fpath?.split('/')[element.fpath?.split('/').length - 2] + p;
				const p2 =p;
				p = '**/' + p + '*.feature';

				var prom_desc =  vscode.workspace.findFiles(p).then((files ) => {
					// if scenarios has as parameter a specific feature
					if (RegExp('.*features/.*\.feature').test(p2)){
						var pyfile = element.test_path?.split('/')[element.test_path.split('/').length -1];
						var label = p2.split('/')[ p2.split('/').length -1];
						var ti = new TestItem(label, itemTypes.feature, 2);
						if(isUndefined(pyfile)) {return Promise.resolve([]);}
						ti.fpath = element.test_path?.replace(pyfile, 'features/'+ label);
						ti.test_path = bdd_funcs.format_test_path(elem.file.path);
						childs.push(ti);
						labels.push(ti.label);

						return childs;
					}
					// if scenarios has as parameter a folder with features
					files.forEach(file => {
						var label = file.path.split('/')[ file.path.split('/').length -1];
						var ti = new TestItem(label, itemTypes.feature, 2);
						ti.fpath = file.path;
						ti.test_path = bdd_funcs.format_test_path(element.fpath?element.fpath:'');
						childs.push(ti);
						labels.push(ti.label);
					});
					return childs;
				});
				promise_all_decs.push(prom_desc);

				// Scenario bdd.decorator
				var decs_single = bdd_funcs.get_lines_starting(document, ['@scenario'], "(");
				for (var i=0; i<decs_single.length; i++){
					var elem = decs_single[i];
					if(i+1 < document.lineCount){
						elem.text += document.lineAt(elem.line + 1).text;
					}

					var scen_name;
					if (elem.text.indexOf("\'") >= 0){
						scen_name = elem.text.split("\'")[3].trim();
					} else if (elem.text.indexOf('"') >= 0){
						scen_name = elem.text.split('"')[3].trim();
					} else {
						continue;
					}

					var y = elem.line;
					var new_name = undefined;
					do{
						y++;
						if(document.lineAt(y).text.trim().indexOf('def') >= 0){
							new_name = document.lineAt(y).text.replace('def', '').split('(')[0].trim();
							break;
						}
					} while( y < document.lineCount-1);
					if(!isUndefined(new_name)){
						this.replacements.set(scen_name, new_name);
					}
				}

			});

			return Promise.all(promise_all_decs).then(pr=>{
				var childs: TestItem[] = [];
					pr.forEach( arr => {
						arr.forEach(element => {
							childs.push(element);
						});
					});
					return childs;
				});
		});
	}

	private get_sub_folders(src: string, element: TestItem): Thenable<TestItem[]>{
		return vscode.workspace.findFiles(src).then((files ) => {
			var childs: TestItem[] = [];
			var labels: string[] = [];
			files.sort((one, two) => (one.path > two.path ? 1 : -1));
			files.forEach(file => {
				if(isUndefined(file)) {return Promise.resolve([]);}

				if(isUndefined(element.fpath)) {return Promise.resolve([]);}
				if(file.path.indexOf(element.fpath) >= 0
					&& file.path.indexOf('test_') >= 0
					&& (file.path.indexOf('/features') >= 0 || !this.only_bdd)
				)
				{
					const label = file.path.replace(element.fpath,'').split('/')[1];
					const collaps = this.state_is_idle()?1:2;
					var type = RegExp(/.*\.py/).test(label)?itemTypes.python: itemTypes.folder;
					var ti = new TestItem(label, type, collaps);
					if (labels.indexOf(ti.label) < 0 && !isUndefined(label))
					{
						ti.fpath = element.fpath + '/' + label;
						ti.test_path = bdd_funcs.format_test_path(ti.fpath);
						childs.push(ti);
						labels.push(ti.label);
					}
				}
			});
			return Promise.resolve(childs);
		});
	}

	private getTestItems(element?: TestItem): Thenable<TestItem[]> {

		if(isUndefined(vscode.workspace.workspaceFolders)) {return Promise.resolve([]);}

		if (isUndefined(element))
		{	// Workspace Folder
			var folder = vscode.workspace.workspaceFolders[0];
			var ti = new TestItem(folder.name, itemTypes.folder, 2);
			ti.fpath = folder.uri.path;
			ti.test_path = bdd_funcs.format_test_path(folder.uri.path);
			this._items.push(ti);
			return Promise.resolve([ti]);
		}else{ // Subfolders - Features - Python Test Files
			if(isUndefined(element.fpath)) {return Promise.resolve([]);}
			const p = vscode.workspace.rootPath?.split('\\', vscode.workspace.rootPath?.split('\\').length-1).join('/');
			if(isUndefined(p)) {return Promise.resolve([]);}
			const relativeFolder = element.fpath.replace(p + '/', '');
			var src = '**' + relativeFolder + '/**/*.py';
			src = src.replace('/'+ vscode.workspace.workspaceFolders[0].name, '');

			if ( RegExp('test_.*\.py').test(element.label) )
			{
				src = src.replace('/' + element.label, '');
				return this.get_features(src, element);
			}
			else if (RegExp('.*\.feature').test(element.label)){
				return this.get_feature_scenarios(src, element);
			}
			else{
				return this.get_sub_folders(src, element);
			}


		}
	}

	private update_test_item_type(item:TestItem){
		// Update Type from output
		if ( isUndefined(item.test_path)){return;}

		if(this.results.has(item.test_path)){
			item.type = this.results.get(item.test_path);
		}
		if(this.is_running(item.test_path)){
			item.type = itemTypes.loadingScenario;
		}
	}

	public run_explorer_test(item: TestItem){
		if(!this.state_is_idle()){return;}
		this.process_explorer_tests_one_by_one(item, false);
	}

	public debug_explorer_test(item: TestItem){
		if(!this.state_is_idle()){return;}
		this.process_explorer_tests_one_by_one(item, true);
	}

	public process_explorer_tests_one_by_one(item: TestItem, debug=true){
		this.action = debug?actionTypes.debug: actionTypes.run ;
		
		if(this.scenarios_to_run.length === 0){
			this.get_scenarios_list(item).then( scens => {
				if(scens.length === 0) {return;}
				this.scenarios_to_run = scens;
				this.running_scenarios = [scens[0]];
				const text = this.running_scenarios[0].test_path;
				this.results.clear();
				this.current_item = item;
				if(item.isScenario){
					item.type = itemTypes.loadingScenario;
				}
				this.view?.reveal(item, {select:true, focus:true, expand: 3});
				this.refreshItem(item);
				this.debug_test(text, debug).then(()=>{
					this.view?.reveal(item, {select:true, focus:true, expand: 3});
				});
			});
		}else
		{
			this.running_scenarios = [this.scenarios_to_run[0]];
			const text = this.running_scenarios[0].test_path;
			if(item.isScenario){
				item.type = itemTypes.loadingScenario;
			}
			this.refreshItem(item);
			this.current_item = item;
			this.debug_test(text, debug).then(() => {
				this.view?.reveal(item, {select:true, focus:true, expand: 3});
				
			});
			
		}

	}
	
	private exec_command(test_path: string | undefined): Thenable<boolean>{
		if (isUndefined(test_path)){return Promise.reject();}
		var exec = require('child_process').exec;
		var tree = this;
		var comm = bdd_funcs.pytest_com +'"'+ test_path + '"';

		do{
			comm = comm.replace('\\', '/');
		}while( comm.indexOf('\\') >=0);
		var root = vscode.workspace.rootPath;
		
		const start_label = "\n<==================  Test Started  ==================>\n";
		bdd_funcs.output.append(start_label);
		bdd_funcs.output.append(test_path);
		comm = 'cd ' + root + ' &' + comm;


		var prom: Promise<boolean> = new Promise((resolve, reject) => {
			exec(comm, tree, function(error: string, stdout: string, stderr: string) {
			// command output is in stdout
			const end_label = "";  //"<======================== END =======================>";
			bdd_funcs.output.append(stdout + end_label);
			bdd_funcs.output.show();
			
			tree.outputs.set(test_path, start_label + test_path + "\n" + stdout + end_label);
			tree.results.set(test_path, itemTypes.scenario);
			if(stdout.indexOf('passed') >= 0){tree.results.set(test_path, itemTypes.passedScenario);}
			if(stdout.indexOf('skipped') >= 0){tree.results.set(test_path, itemTypes.skippedScenario);}
			if(stdout.indexOf('failed') >= 0){tree.results.set(test_path, itemTypes.failedScenario);}

			if (stdout ===''){reject(stderr);}
			resolve(true);
			
			tree.debugSessionStoped(true);

			});
		});

		return prom;
	}

	public debug_test(test_path: string|undefined , debug=true){
		var root_path =  this.get_root_folder()?.uri.fsPath + '\\';
		root_path = bdd_funcs.format_test_path(root_path);

		var opt = {
			name: "Python: pytest",
			type: "python",
			console: "internalConsole",
			justmycode: false,
			noDebug:!debug,
			request: "launch",
			module: "pytest",
			args: ["--log-file", root_path +  bdd_funcs.log_file,
				   "--log-file-level", "DEBUG",
				   "--log-file-format", "%(asctime)s-[%(levelname)8s]-%(message)s-(%(filename)s:%(lineno)s)",
				   "--log-file-date-format", "%Y-%m-%d_%H:%M:%S",
				   "--debug",
				   "--no-print-logs",
				   test_path,
				],

		};
		if(!debug){
			return this.exec_command(test_path);
		}
		this.results.set(test_path, itemTypes.scenario);
		return vscode.debug.startDebugging(this.get_root_folder(), opt, );		
	}

	private debugSessionStopedListener = vscode.debug.onDidTerminateDebugSession( ds => {
		this.debugSessionStoped();
	});

	private debugSessionStoped(get_from_output=false){
		this.running_scenarios = [];
		if(isUndefined(this.current_item)){return;}
		if(this.scenarios_to_run.length === 0){
			this.action = actionTypes.idle;
		}
		var item_finished = this.scenarios_to_run.shift();
		
		if(this.current_item.isScenario){
			var type_result = itemTypes.scenario; 
			if(this.results.has(this.current_item.test_path)) {
				type_result = this.results.get(this.current_item.test_path);
			}
			this.current_item.type = type_result;
		}
		this.refreshItem(this.current_item);

		if(this.scenarios_to_run.length === 0){
			this.action = actionTypes.idle;
  			return;
		}
		this.process_explorer_tests_one_by_one(this.current_item, this.action === actionTypes.debug);
	}

	public stopDebuging(){
		this.scenarios_to_run = [];
	}

	private get_scenarios_list(item: TestItem): Thenable<TestItem[]> {
		return this.getChildren(item).then(childs => {
			if(item.isScenario){ return [item];}
			if ( childs.length === 0 ) { return [];}
			if ( isUndefined(childs[0].test_path)){ return [];}
			
			if ( childs[0].test_path?.indexOf('::test_')>=0){
				return childs;
			}
			var promise_all: Array<Thenable<TestItem[]>> = [];

			childs.forEach(ch => {
				var prom = this.get_scenarios_list(ch);

				promise_all.push(prom);
			});

			return Promise.all(promise_all).then(pr=>{
				var childs: TestItem[] = [];
					pr.forEach( arr => {
						arr.forEach(element => {
						childs.push(element);
						});
					});
					return childs;
			});

		} );
	}

	private is_running(test_path: string){
		var found =  false;
		this.running_scenarios.forEach( sc => {
			if( test_path === sc.test_path){
				found = true;
				return;
			}
		});
		return found;

	}

	private tree_change = this.onDidChangeTreeData(item => {
	});

	private get_root_folder() {
		if (isUndefined(vscode.workspace.rootPath)) {return;}
		var uri = vscode.Uri.file(vscode.workspace.rootPath);
		return vscode.workspace.getWorkspaceFolder(uri);
	}

	private typeFromResult(type: string, test_path: string) {
		if (type === itemTypes.scenario && this.results.has(test_path))
		{
			return this.results.get(test_path);
		}
		return itemTypes.none;
	}

	public go_to_source(item: TestItem){
		if(item.type === itemTypes.feature || item.type === itemTypes.python){
			if (isUndefined(item.fpath)) {return;}
			bdd_funcs.show_doc(item.fpath).then(te => {
				bdd_funcs.select_focus_line(te, 0);
			});

		}else if(item.isScenario){
			if (isUndefined(item.fpath)) {return;}
			bdd_funcs.show_doc(item.fpath.split('::')[0]).then(te => {
				var lines_count = te.document.lineCount;
				for (var i = 0; i<lines_count; i++)
				{
					var line = te.document.lineAt(i).text.trim();
					var scen ='';
					if(line.split(':').length === 2){
					scen = line.split(':')[1].trim();
					}
					var fun = line.split('(')[0].replace('def', '').trim();
					if(item.label === scen || item.label === fun){
						bdd_funcs.select_focus_line(te, i);
					}
				}
			});
		}
	}
	
	private pathExists(p: string): boolean {
		try {
			fs.accessSync(p);
		} catch (err) {
			return false;
		}

		return true;
	}

	public item_selected(item: TestItem){
		const out_text = this.outputs.get(item.test_path);
		if ( out_text !== "" && !isUndefined(out_text)){
			bdd_funcs.output.clear();
			bdd_funcs.output.append(out_text);
			bdd_funcs.output.show();		
		}
		else{
			this.view?.reveal(item, {select:true, focus:true, expand: true});
		}
	}

	private item_expanded = this.view?.onDidExpandElement( ls => {
    var x = 1;
	});

}

export class TestItem extends vscode.TreeItem {

	constructor(
		public label: string,
		public type: string,
		public collapsibleState: vscode.TreeItemCollapsibleState,
		// public command?: vscode.Command,
		public fpath?: string,
		public test_path?: string,
		public contextValue?: string,
		public term_output?: string,

	) {
		super(label, collapsibleState);

	}

	command = {
			command: "bdd.item_selected",
			title: "Select Item",
			arguments: [this]
		};
	

	get tooltip(): string {
		return `${this.label}-${this.type}`;
	}

	get description(): string {
		return '';
	}

	get isScenario(): boolean{
		if ( this.type ===itemTypes.scenario
			|| this.type ===itemTypes.loadingScenario
			|| this.type ===itemTypes.passedScenario
			|| this.type ===itemTypes.skippedScenario
			|| this.type ===itemTypes.failedScenario
			){return true;}

		return false;
	}

	get icon():string{
		var svg = 'folder.svg';
		if( this.type === itemTypes.scenario){
			svg = 'test.svg';
		} else if ( this.type ===itemTypes.loadingScenario){
			svg = 'loading.svg';
		} else if ( this.type ===itemTypes.passedScenario){
			svg = 'passed.svg';
		} else if ( this.type ===itemTypes.skippedScenario){
			svg = 'skipped.svg';
		} else if ( this.type ===itemTypes.failedScenario){
			svg = 'failed.svg';
		} else if (  this.type === itemTypes.python){
			svg = 'python.svg';
		} else if (  this.type === itemTypes.feature){
			svg = 'cucumber.svg';
		}
		return svg;
	}

	get iconPath(){
		var iconPath = {
			light: path.join(__filename, '..', '..', 'resources', 'light', this.icon),
			dark: path.join(__filename, '..', '..', 'resources', 'dark', this.icon)
		};
		return iconPath;
	}

}

export class TestResult {
	constructor(
		public name: string,
		public result: string,
	){
	}

}

enum itemTypes {
	loadingScenario = 'loading-scenario',
	passedScenario = 'passed-scenario',
	failedScenario = 'failed-scenario',
	skippedScenario = 'skipped-scenario',
	scenario = 'scenario',
	feature = 'feature',
	python = 'python',
	folder = 'folder',
	none = '',
}

enum actionTypes {
	idle = "",
	busy = "busy",
	debug = "  --  Debugging . . .",
	run = "  --  Running . . .",
}