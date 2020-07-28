/*---------------------------------------------------------
 * Copyright (C) Microsoft Corporation. All rights reserved.
 *--------------------------------------------------------*/

import * as vscode from 'vscode';
import { legend, DocumentSemanticTokensProvider } from './scemanticToken';
import { TestItemProvider} from './testExplorer';
import * as bdd from './bdd_funcs';
import { isUndefined } from 'util';


var search: bdd.Search;
export var testProv = new TestItemProvider();

export function activate(context: vscode.ExtensionContext) {
	// Search for BDD Steps and Decorators
	if(!search){
		search = bdd.search_step_files_and_decs();
	}

	// Commands
	vscode.commands.registerCommand('hw2.search_for_steps', () => {
		search = bdd.search_step_files_and_decs();
	});
	vscode.commands.registerCommand('hw2.go2def', () => {
		bdd.go_to_step_definition(search.step_decs);
	});
	vscode.commands.registerCommand('hw2.run_scenario', () => {
		bdd.run_scenario();
	});
	vscode.commands.registerCommand('hw2.debug_scenario', () => {
		bdd.debug_scenario();
	});

	// Completions Provider
	const complsProv =vscode.languages.registerCompletionItemProvider('feature', {
		provideCompletionItems(document: vscode.TextDocument, position: vscode.Position,
							   token: vscode.CancellationToken, context: vscode.CompletionContext){
				return bdd.get_completions(search);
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
	testProv.coms.push(vscode.commands.registerCommand('hw2.runItem', (item) => {
		testProv.run_explorer_test(item);
	}))
	testProv.coms.push(vscode.commands.registerCommand('hw2.debugItem', (item) => {
		testProv.debug_explorer_test(item);
	}))
	testProv.coms.push(vscode.commands.registerCommand('hw2.go2source', (item) => {
		testProv.go_to_source(item);
	}))
	testProv.coms.push(vscode.commands.registerCommand('hw2.refreshTestTreeView', () => {
		testProv.refresh();
	}))
	testProv.coms.push(vscode.commands.registerCommand('hw2.stopDebuging', () => {
		testProv.stopDebuging();
	}))
	testProv.coms.push(vscode.commands.registerCommand('hw2.collapseAll', () => {
		testProv.collapseAll();
	}))
	testProv.coms.push(vscode.commands.registerCommand('hw2.expandAll', () => {
		testProv.expandAll();
	}))
	testProv.coms.push(vscode.commands.registerCommand('hw2.onlyBdd', () => {
		testProv.switch_bdd_filter();
	}))
	testProv.coms.push(vscode.commands.registerCommand('hw2.show_output', (item) => {
		testProv.show_output(item);
	}))
}