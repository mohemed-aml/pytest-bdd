/*---------------------------------------------------------
 * Copyright (C) Microsoft Corporation. All rights reserved.
 *--------------------------------------------------------*/

import * as vscode from 'vscode';
import { legend, DocumentSemanticTokensProvider } from './scemanticToken';
import { TestItemProvider} from './testExplorer';
import { RefItemProvider} from './RefsExplorer';
import * as bdd_funcs from './bdd_funcs';
import { isUndefined } from 'util';
import { pseudoRandomBytes } from 'crypto';


var searchDecs: bdd_funcs.Search;
export var testProv = new TestItemProvider();
export var refsProv = new RefItemProvider();

export function activate(context: vscode.ExtensionContext) {
	// Search for BDD Steps and Decorators
	if(!searchDecs){
		searchDecs = bdd_funcs.search_step_files_for_decs();
	}
	// Commands
	vscode.commands.registerCommand('bdd.search_for_steps', () => {
		searchDecs = bdd_funcs.search_step_files_for_decs();
	});
	vscode.commands.registerCommand('bdd.go2def', () => {
		bdd_funcs.go_to_step_definition(searchDecs.step_decs);
	});
	vscode.commands.registerCommand('bdd.run_scenario', () => {
		bdd_funcs.run_scenario();
	});
	vscode.commands.registerCommand('bdd.debug_scenario', () => {
		bdd_funcs.debug_scenario();
	});
	vscode.commands.registerCommand('bdd.find_references', () => {
		bdd_funcs.search_feature_files_for_refs().then( (recs)=>{
			var line = vscode.window.activeTextEditor?.selection.active.line;
			if ( isUndefined(line)) {return;}
			var doc = vscode.window.activeTextEditor?.document;
			if ( isUndefined(doc)) {return;}
			var dec = vscode.window.activeTextEditor?.document.lineAt(line).text;

	 		var text = dec;
			if ( isUndefined(text)) {return;}
			if(text.indexOf(')') < 0){
				
				text = text.replace('+', '');
				text = text.replace('\\', '');
				text = bdd_funcs.format_decorator(text);
				text += bdd_funcs.format_decorator(doc.lineAt(line + 1).text);
			}else{
				text = bdd_funcs.format_decorator(text);
			}
			dec = text;

			dec.replace('{', "\"").replace('}', "\"");
	
			var rec_from_dec = new bdd_funcs.Record();
			rec_from_dec.text = dec;

			var results: bdd_funcs.Record[] = [];
			recs.forEach(rec =>{
				if(bdd_funcs.record_matches_step(rec_from_dec, rec.text))
				{
					results.push(rec);
				}
			});
			init_refs_explorer();
			refsProv.results = results;
			
			// var commands = 	vscode.commands.getCommands().then(coms =>{
			// 	var wcomms = [];
			// 	coms.forEach( c=>{
			// 		if (c.startsWith('workbench.vie')){
			// 			wcomms.push(c);
			// 		}
			// 	});	
			
			// });

			vscode.commands.executeCommand("workbench.view.extension.bdd_references_container");

			
		});
	});
	
	// Completions Provider
	const complsProv =vscode.languages.registerCompletionItemProvider('feature', {
		provideCompletionItems(document: vscode.TextDocument, position: vscode.Position,
							   token: vscode.CancellationToken, context: vscode.CompletionContext){
			var starting = document.lineAt(position.line).text
				.slice(0, position.character-1).trim();
			var items =  bdd_funcs.get_completions(searchDecs, starting);
			return items;
		}
	});

	context.subscriptions.push(complsProv);

	// Scemantic Provider
	const scemProv = vscode.languages.registerDocumentSemanticTokensProvider(
		{ language: 'feature', scheme: 'file'}, new DocumentSemanticTokensProvider(), legend);
	context.subscriptions.push(scemProv);

	// Test Explorer	
	vscode.window.registerTreeDataProvider('pytest', testProv);
	testProv.view = vscode.window.createTreeView("pytest", {treeDataProvider: testProv, showCollapseAll: true});
	init_test_explorer(testProv);


	vscode.window.registerTreeDataProvider('bdd_refs', refsProv);
	refsProv.view = vscode.window.createTreeView("bdd_refs", {treeDataProvider: refsProv, showCollapseAll: true});

	
}

function init_refs_explorer(){
	refsProv.coms.forEach(element => { element.dispose();});
	// References Explorer	
	refsProv.view?.dispose();
	
	refsProv = new RefItemProvider();
	vscode.window.registerTreeDataProvider('bdd_refs', refsProv);
	refsProv.view = vscode.window.createTreeView("bdd_refs", {treeDataProvider: refsProv, showCollapseAll: true});

	// Refs Explorer TreeView Commands
	refsProv.coms.push(vscode.commands.registerCommand('bdd.go2Reference', (item) => {
		refsProv.go2Reference(item);
	}));

}

function init_test_explorer(testProv: TestItemProvider){
	testProv.coms.forEach(element => { element.dispose();});

	// Test Explorer TreeView Commands
	testProv.coms.push(vscode.commands.registerCommand('bdd.runItem', (item) => {
		testProv.run_explorer_test(item);
	}));
	testProv.coms.push(vscode.commands.registerCommand('bdd.debugItem', (item) => {
		testProv.debug_explorer_test(item);
	}));
	testProv.coms.push(vscode.commands.registerCommand('bdd.go2source', (item) => {
		testProv.go_to_source(item);
	}));
	testProv.coms.push(vscode.commands.registerCommand('bdd.refreshTestTreeView', () => {
		testProv.refresh();
	}));
	testProv.coms.push(vscode.commands.registerCommand('bdd.stopDebuging', () => {
		testProv.stopDebuging();
	}));
	testProv.coms.push(vscode.commands.registerCommand('bdd.collapseAll', () => {
		testProv.collapseAll();
	}));
	testProv.coms.push(vscode.commands.registerCommand('bdd.expandAll', () => {
		testProv.expandAll();
	}));
	testProv.coms.push(vscode.commands.registerCommand('bdd.onlyBdd', () => {
		testProv.switch_bdd_filter();
	}));
	testProv.coms.push(vscode.commands.registerCommand('bdd.item_selected', (item) => {
		testProv.item_selected(item);
	}));
}