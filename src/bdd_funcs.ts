import * as vscode from 'vscode';
import {isUndefined} from 'util';
import {testProv} from './extension';

export var output = vscode.window.createOutputChannel('bdd-output (run)');
export var term = vscode.window.createTerminal('bdd-output');

export class Record {
	text = '';
	file: vscode.Uri = vscode.Uri.prototype;
	line: number = -1;
}

export class Search {
	step_decs: Array<Record> = [];
	step_files: Array<vscode.Uri> = [];
	constructor(decs: Record[], files: vscode.Uri[]) {
		this.step_decs = decs;
		this.step_files = files;
	}
}

export function exec_command(com: string){
	output.append(com);
	output.show();
	var exec = require('child_process').exec;

	exec(com, function(error: string, stdout: string, stderr: string) {
	// command output is in stdout
	output.append(stdout);
	output.show();
	});
}

export const log_file: string = "pytest_bdd_logs.log";
export const term_log_file: string = "pytest_bdd_output.txt";

export function debug_scenario(){
	run_scenario(true);
}
export function run_scenario(debug=false){
	// Get step text from the active text editor
	var line_num = vscode.window.activeTextEditor?.selection.start.line;
	if (isUndefined(line_num)){return;}
	do {
		var step = vscode.window.activeTextEditor?.document.lineAt(line_num);
		if (isUndefined(step)){	return;	}
		line_num -= 1;
	} while( line_num >=0 && step?.text.indexOf('Scenario') < 0);
	// Go to step definition

	if (step?.text.indexOf('Scenario') >= 0){
		var step_str = step.text.replace('Scenario:', '').trim();
		step_str = format_test_name(step_str);

		var filename = vscode.window.activeTextEditor?.document.uri.path;
		if (isUndefined(filename)){return;}
		var sub_dir = filename.split('/')[filename.split('/').length-3];
		sub_dir = '**/' + sub_dir + '/test_*.py';
		vscode.workspace.findFiles(sub_dir).then((files, ) => {
			files.forEach((file) => {
				// TODO Check which is the correct file
				var comm = 'pytest --cache-clear  "'+ file.fsPath + '::test_' + step_str + '"';
				do{
					comm = comm.replace('\\', '/');
				}while( comm.indexOf('\\') >=0);
				var root = vscode.workspace.rootPath;
				// comm =  'cd ' + root + ' &' + comm
				// exec_command(comm)
				if(debug){
					testProv.debug_test(file.fsPath + '::test_' + step_str, true)
				}else{
					term.sendText('cd ' + root );
					term.sendText(comm);
					term.show();
				}


			});
		});
		return;
	}else{
		var line_num = vscode.window.activeTextEditor?.selection.start.line;
		if (isUndefined(line_num)){return;}
		do {
			var step = vscode.window.activeTextEditor?.document.lineAt(line_num);
			if (isUndefined(step)){	return;	}
			line_num -= 1;
		} while( line_num >=0 && step?.text.indexOf('def ') < 0);

		var filename = vscode.window.activeTextEditor?.document.uri.path;
		filename = filename?.replace('/c:/', 'C:/').replace('/C:/', 'C:/');
		var step_str = step.text.split('(')[0].replace('def', '').trim();
		var comm = 'pytest --cache-clear  "'+ filename + '::' + step_str + '"';
		do{
			comm = comm.replace('\\', '/');
		}while( comm.indexOf('\\') >=0);
		var root = vscode.workspace.rootPath;
		// comm =  'cd ' + root + ' &' + comm
		// exec_command(comm)
		if(debug){
			testProv.debug_test(filename + '::' + step_str, true)
		}else{
			term.sendText('cd ' + root );
			term.sendText(comm);
			term.show();
		}
	}
}

export function format_test_name(name: string): string{
	return name.replace(/ /gi, '_').replace(/-/gi, '').toLowerCase();
}

export function get_completions(search: Search): vscode.CompletionItem[] {
	var compls: Array<vscode.CompletionItem> = [];
	search.step_decs.forEach(element => {
		var completion_text = element.text;

		while (completion_text.indexOf('{') >= 0){
			completion_text = completion_text.replace('{','"');
			completion_text = completion_text.replace('}','"');
		}

		const snip = new vscode.CompletionItem(completion_text);
		var insert_text = completion_text.charAt(0).toUpperCase() + completion_text.slice(1);
		snip.insertText = new vscode.SnippetString(insert_text);
		var list = element.file.path.split('/');
		var fname = list[list.length-1];
		var suite = list[list.length-3];
		var doc = 'Directory: '+ suite + ".step_defs" ;
		snip.documentation = new vscode.MarkdownString(doc, true);
		snip.documentation.appendCodeblock('File: '+ fname, 'python');
		snip.documentation.appendCodeblock('\n' + insert_text);

		snip.kind = vscode.CompletionItemKind.Text;
		if (compls.indexOf(snip) <= 0 ){
			compls.push(snip);
		}
	});
	// return all completion items as array
	return compls;
}

function record_matches_step(record: Record, step: string|undefined): Boolean
{
	step = step?.toLowerCase();
	var rec_text = record.text.toLowerCase();
	if ( isUndefined(step) ){
		step = '';
	}
	if ( step.indexOf('and') === 0){
		var sb = rec_text.split(' ')[0];
		step = step.replace('and', sb);
	}

	var p = rec_text.indexOf('{');
	while(p >= 0){
		var p2 = rec_text.indexOf('}', p + 1);
		var sb = rec_text.substring(p, p2 + 1);
		rec_text = rec_text.replace(sb, '__');
		p = rec_text.indexOf('{');
	}

	var p = step.indexOf('"');
	while(p >= 0){
		var p2 = step.indexOf('"', p + 1);
		var sb = step.substring(p, p2 + 1);
		step = step.replace(sb, '__');
		p = step.indexOf('"');
	}

	if (rec_text === step){
		return true;
	}
  	return false;
}

export function get_lines_starting(document: vscode.TextDocument, start_words: Array<string>, spl: string): Record[]
{
	var lines_count = document.lineCount;
	var i = 0;
	var records = [];
	for (i = 0; i<lines_count; i++)
	{
		var line = document.lineAt(i).text.trim();
		if (line === ""){
			continue;
		}

		var start_word = line.split(spl)[0].trim();
		if ( start_words.indexOf(start_word) >= 0){
			var rec = new Record();
			rec.text = line;
			rec.file = document.uri;
			rec.line = i;
			records.push(rec);
		}
	}
	return records;
}

export function get_lines_including(document: vscode.TextDocument, are_words: Array<string>, spl: string): Record[]
{
	var lines_count = document.lineCount;
	var i = 0;
	var records = [];
	for (i = 0; i<lines_count; i++)
	{
		var line = document.lineAt(i);
		if (line.isEmptyOrWhitespace){continue;}
		for(var iw=0; iw<are_words.length; iw++){
			if ( line.text.indexOf(are_words[iw]) >= 0){
				var rec = new Record();
				rec.text = line.text;
				rec.file = document.uri;
				rec.line = i;
				records.push(rec);
			}
		}
	}
	return records;
}

export function go_to_step_definition(step_decs: Record[]){
	// Get step text from the active text editor
	var line_num = vscode.window.activeTextEditor?.selection.start.line;
	if (isUndefined(line_num)){
		return;
	}
	do {
		var line = vscode.window.activeTextEditor?.document.lineAt(line_num);
		if (isUndefined(line)){return;}
		line_num -= 1;
	} while( line_num >=0 && line?.text.indexOf('|') >= 0);
	// Go to step definition
	const step = line?.text.trim().replace('  ', ' ',).replace('  ', ' ',);

	step_decs.forEach(record=>{
		if (record_matches_step(record, step)){
			vscode.workspace.openTextDocument(record.file).then((a: vscode.TextDocument) => {
				vscode.window.showTextDocument(a, 2, false).then(e => {
					select_focus_line(e, record.line);
				});
			});
		}
	});
}

export function get_doc_from_path(path: string): Thenable<vscode.TextDocument>{
	const uri = vscode.Uri.file(path);
	return vscode.workspace.openTextDocument(uri);
}

export function show_doc(path: string, col=1): Thenable<vscode.TextEditor>{
	return get_doc_from_path(path).then(doc => {
		return vscode.window.showTextDocument(doc, col, false);
	});
}

export function select_focus_line(doc: vscode.TextEditor, line: number)
{
	var pos = new vscode.Position(line, 0);
	var pos2 = new vscode.Position(line+1, 0);
	doc.selection = new vscode.Selection(pos, pos2);
	var range = new vscode.Range(pos, pos2);
	doc.revealRange(range, 3);
}

export function search_step_files_and_decs(): Search{

	var step_decs:Array<Record> = [] = [];
	var step_files:Array<vscode.Uri> = [] = [];
	vscode.workspace.findFiles("**/step_defs/*.py").then((files ) => {
		files.forEach((file) => {
			if (step_files.indexOf(file) < 0 ){
				step_files.push(file);
			}
			vscode.workspace.openTextDocument(file).then((document) => {
				var start_words = ['@given', '@when', '@then'];
				var decs : Array<Record> =
					get_lines_starting(document, start_words, "(");
				decs.forEach(element => {
					element.text = element.text.replace('@','');
					element.text = element.text.replace('(Parser(\'',' ');
					element.text = element.text.replace('\'))',' ');
					element.text = element.text.replace('(\'',' ');
					element.text = element.text.replace('\')','');
					element.text = element.text.replace('\\n{table:T}',' ');
					element.text = element.text.trim();
					step_decs.push(element);
				});

			});
		});
	});

	return new Search(step_decs, step_files);
}

vscode.workspace.onDidSaveTextDocument((document: vscode.TextDocument) => {
	if ((document.languageId === "feature"
		|| (document.languageId === "python" && document.fileName.indexOf('step_defs')>=0) )
		&& document.uri.scheme === "file") {
			vscode.commands.executeCommand('hw2.search_for_steps');
    }
});