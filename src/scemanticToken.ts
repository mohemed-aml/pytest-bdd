import * as vscode from 'vscode';

const tokenTypes = new Map<string, number>();
const tokenModifiers = new Map<string, number>();

export const legend = (function () {
	const tokenTypesLegend = [
		'comment', 'string', 'keyword', 'number', 'regexp', 'operator', 'namespace',
		'type', 'struct', 'class', 'interface', 'enum', 'typeParameter', 'function',
		'member', 'macro', 'variable', 'parameter', 'property', 'label', 'gherkin-table-header'
	];
	tokenTypesLegend.forEach((tokenType, index) => tokenTypes.set(tokenType, index));

	const tokenModifiersLegend = [
		'declaration', 'documentation', 'readonly', 'static', 'abstract', 'deprecated',
		'modification', 'async'
	];
	tokenModifiersLegend.forEach((tokenModifier, index) => tokenModifiers.set(tokenModifier, index));

	return new vscode.SemanticTokensLegend(tokenTypesLegend, tokenModifiersLegend);
})();

interface IParsedToken {
	line: number;
	startCharacter: number;
	length: number;
	tokenType: string;
	tokenModifiers: string[];
}

export class DocumentSemanticTokensProvider implements vscode.DocumentSemanticTokensProvider {
	async provideDocumentSemanticTokens(document: vscode.TextDocument, token: vscode.CancellationToken): Promise<vscode.SemanticTokens> {
		const allTokens = this._parseText(document.getText());
		const builder = new vscode.SemanticTokensBuilder();
		allTokens.forEach((token) => {
			builder.push(token.line, token.startCharacter, token.length, this._encodeTokenType(token.tokenType), this._encodeTokenModifiers(token.tokenModifiers));
		});
		return builder.build();
	}

	private _encodeTokenType(tokenType: string): number {
		if (tokenTypes.has(tokenType)) {
			return tokenTypes.get(tokenType)!;
		} else if (tokenType === 'notInLegend') {
			return tokenTypes.size + 2;
		}
		return 0;
	}

	private _encodeTokenModifiers(strTokenModifiers: string[]): number {
		let result = 0;
		for (let i = 0; i < strTokenModifiers.length; i++) {
			const tokenModifier = strTokenModifiers[i];
			if (tokenModifiers.has(tokenModifier)) {
				result = result | (1 << tokenModifiers.get(tokenModifier)!);
			} else if (tokenModifier === 'notInLegend') {
				result = result | (1 << tokenModifiers.size + 2);
			}
		}
		return result;
	}

	private _parseText(text: string): IParsedToken[] {
		const r: IParsedToken[] = [];
		const lines = text.split(/\r\n|\r|\n/);
		for (let i = 0; i < lines.length; i++) {
			const line = lines[i];
			// line.split(' ').forEach((word, index) =>{
			// 	word = word.trim();
			// 	if (['Given', 'When', 'Then', 'And'].indexOf(word) >= 0
			// 	&& line.trimLeft().startsWith(word)){
			// 		r.push({
			// 			line: i,
			// 			startCharacter: line.indexOf(word),
			// 			length: word.length,
			// 			tokenType: 'keyword',
			// 			tokenModifiers: this._parseTextToken(word),
			// 		});
			// 	}

			// 	if(word.startsWith('"') && word.endsWith('"')){
			// 		r.push({
			// 			line: i,
			// 			startCharacter: line.indexOf(word),
			// 			length: word.length,
			// 			tokenType: 'number',
			// 			tokenModifiers: this._parseTextToken(word),
			// 		});
			// 	}

			// });

			var pos = line.indexOf('|');
			const pos2 = line.lastIndexOf('|');
			if (pos >=0 && pos2 > pos){
				if (i-1 >= 0 && lines[i-1].indexOf('|') < 0){
					const word = line.substring(pos, pos2 + 1);
					word.split('|').forEach(sub_word=>{
						// Gherkin Table Header Words
						r.push({
							line: i,
							startCharacter: line.indexOf(sub_word),
							length: sub_word.length,
							tokenType: 'comment',
							tokenModifiers: this._parseTextToken(sub_word),
						});
					});
				}
			}
		}
		return r;
	}

	private _parseTextToken(text: string): string[]  {
		const parts = text.split('.');
		return parts.slice(1);
	}
}
