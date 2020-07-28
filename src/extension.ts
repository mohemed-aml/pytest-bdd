/*---------------------------------------------------------
 * Copyright (C) Microsoft Corporation. All rights reserved.
 *--------------------------------------------------------*/

import * as vscode from 'vscode';
import { legend, DocumentSemanticTokensProvider } from './scemanticToken';
import { TestItemProvider} from './testExplorer';
import * as bdd_funcs from './bdd_funcs';
import { isUndefined } from 'util';


var search: bdd_funcs.Search;
export var testProv = new TestItemProvider();

export function activate(context: vscode.ExtensionContext) {
	// Search for BDD Steps and Decorators
	if(!search){
		search = bdd_funcs.search_step_files_and_decs();
	}

	// Commands
	vscode.commands.registerCommand('bdd.search_for_steps', () => {
		search = bdd_funcs.search_step_files_and_decs();
	});
	vscode.commands.registerCommand('bdd.go2def', () => {
		bdd_funcs.go_to_step_definition(search.step_decs);
	});
	vscode.commands.registerCommand('bdd.run_scenario', () => {
		bdd_funcs.run_scenario();
	});
	vscode.commands.registerCommand('bdd.debug_scenario', () => {
		bdd_funcs.debug_scenario();
	});

	// Completions Provider
	const complsProv =vscode.languages.registerCompletionItemProvider('feature', {
		provideCompletionItems(document: vscode.TextDocument, position: vscode.Position,
							   token: vscode.CancellationToken, context: vscode.CompletionContext){
				return bdd_funcs.get_completions(search);
		}
	});
	context.subscriptions.push(complsProv);

	// Scemantic Provider
	const scemProv = vscode.languages.registerDocumentSemanticTokensProvider(
		{ language: 'feature', scheme: 'file'}, new DocumentSemanticTokensProvider(), legend);
	context.subscriptions.push(scemProv);


	// Test Explorer	
	
	vscode.window.registerTreeDataProvider('pytest', testProv);
	testProv.view = vscode.window.createTreeView("pytest", {treeDataProvider: testProv});
	init_test_explorer(testProv);

	
}

function init_test_explorer(testProv: TestItemProvider){
	testProv.coms.forEach(element => { element.dispose()});

	// Test Explorer TreeView Commands
	testProv.coms.push(vscode.commands.registerCommand('bdd.runItem', (item) => {
		testProv.run_explorer_test(item);
	}))
	testProv.coms.push(vscode.commands.registerCommand('bdd.debugItem', (item) => {
		testProv.debug_explorer_test(item);
	}))
	testProv.coms.push(vscode.commands.registerCommand('bdd.go2source', (item) => {
		testProv.go_to_source(item);
	}))
	testProv.coms.push(vscode.commands.registerCommand('bdd.refreshTestTreeView', () => {
		testProv.refresh();
	}))
	testProv.coms.push(vscode.commands.registerCommand('bdd.stopDebuging', () => {
		testProv.stopDebuging();
	}))
	testProv.coms.push(vscode.commands.registerCommand('bdd.collapseAll', () => {
		testProv.collapseAll();
	}))
	testProv.coms.push(vscode.commands.registerCommand('bdd.expandAll', () => {
		testProv.expandAll();
	}))
	testProv.coms.push(vscode.commands.registerCommand('bdd.onlyBdd', () => {
		testProv.switch_bdd_filter();
	}))
	testProv.coms.push(vscode.commands.registerCommand('bdd.show_output', (item) => {
		testProv.show_output(item);
	}))
}