import * as vscode from 'vscode';
import * as bdd_funcs from './bdd_funcs';
import { isUndefined, isNull } from 'util';

class testPool {
    public common = new Map();
    public bdd = new Map();
    public testsDiscoveryFInished = false;
    public notCommonNames: string[] = [];

    public append(test: TestCase ): void {
        test.isBdd?this.bdd.set(test.label, test):this.common.set(test.label, test);
        if (test.isBdd && !isUndefined(test.funcName)){
            this.notCommonNames.push(test.funcName);
        }
    }

    get bddTests(): TestCase[]{
        return Array.from(this.bdd.values());
    }
    get commonTests(): TestCase[]{
        return Array.from(this.common.values());
    }
    get tests(): TestCase[]{
        return this.bddTests.concat(this.commonTests);
    }

    public getTestFromLabel(label: string){
        var test = this.bdd.get(label);
        if(!isUndefined(test)) {return test;}
        return this.common.get(label);
    }

    public getTestsFromTestPath(path: string): TestCase[]{
        var tests: TestCase[] = [];
        this.tests.forEach( test=>{
            if (test.testPath === path){tests.push(test);}
        });
        return tests;
    }

    public getTestsFromFeaturePath(path: string): TestCase[]{
        var tests: TestCase[] = [];
        this.tests.forEach( test=>{
            if (test.featurePath === path){tests.push(test);}
        });
        return tests;
    }

    
    public getFeaturesFromTestPath(path: string): string[]{
        var tests: string[] = [];
        this.tests.forEach( test=>{
            if (test.featurePath === path
                && !isUndefined(test.feature))
                {tests.push(test.feature);
            }
        });
        return tests;
    }

    public discoverTests(): Thenable<void[]> {

        return vscode.workspace.findFiles('**\\*.py').then( files=>{
            var testsProms: Array<Thenable<void>> = [];
            files.forEach(file => {
                var doc = bdd_funcs.get_doc_from_path(file.path);
                var filePath = file.path;
                testsProms.push(doc.then(td =>{
                    var casesProms = [];
                    var text = td.getText();
                    // Check For scenarios importing features
                    // scenarios("./features/")
                    var scenarios = text.match(/scenarios\s*\(\s*['|"].*['|"]\s*\)/g);
                    if(!isNull(scenarios)){
                        casesProms.push(this.scenariosInTestFile(scenarios, filePath));
                    }
                    // Check For @scenario decorator importing scenario
                    // @scenario('./features/example.feature', 'My 3rd Scenario')
                    // def test_function():
                    const rx = /@scenario\s*\(\s*['|"].*['|"]\s*,\s*['|"].*['|"]\s*\).*\r\n.*def\s*test\w*\(/g;
                    var scenario = text.match(rx); 
                    if(!isNull(scenario)){
                        casesProms.push(this.scenarioInTestFile(scenario, filePath).then(v=>{

                       }));
                    }
                    // Check For common
                    // def test...
                    var tests = text.match(/def\s{1,}test\w*/g);
                    if(!isNull(tests)){
                        casesProms.push(this.testsInTestFile(tests, filePath, text));
                    }
                    Promise.all(casesProms);
                }));
            });
            return Promise.all(testsProms);
            this.testsDiscoveryFInished = true;
        });
    }

    
    private testsInTestFile(tests: string[], filePath: string, text: string){
        var prom: Promise<boolean> = new Promise((resolve, reject) => {
            tests?.forEach(test => {
                test = test.replace('def', '').trim();
                var line = text.slice(0, text.indexOf(test)).match(/\n/g)?.length;
                if (isUndefined(line)){return;}
                if (this.notCommonNames.includes(test)){return;}
                var t = new TestCase(line, test, filePath);
                this.append(t);
            });
            resolve();
        });
        return prom;
    }

    private scenariosInTestFile(scens: string[], filePath: string){
        var featuresProms: Array<Thenable<void[]>> = [];
        scens?.forEach(scen => {
            var scenarioPath = filePath.slice(0,filePath.lastIndexOf('/'));
            var regarr = scen.match(/["|'].*["|']./);
            if(isNull(regarr)){return;}
            var path = Array.from(regarr)[0];
            path.match(/\.\.\//g)?.forEach( rep => {
                scenarioPath = scenarioPath.slice(0,scenarioPath.lastIndexOf('/'));
            });

            var pathToAppend =  path.match(/\/[^\.].*\//);
            scenarioPath += pathToAppend;
            var relPattern = new vscode.RelativePattern(scenarioPath,  '**/*.feature');
            featuresProms.push(vscode.workspace.findFiles(relPattern).then(features =>{
                var testsProms: Array<Thenable<void>> = [];
                features.forEach(feature =>{
                    testsProms.push(bdd_funcs.get_doc_from_path(feature.path).then(td =>{
                        var text = td.getText();
                        var tests = text.match(/(Scenario:|Scenario Outline:).*/g);
                        tests?.forEach(test=>{
                            var line = text.slice(0, text.indexOf(test)).match(/\n/g)?.length;
                            var label = test.replace(/Scenario:/, '')
                                .replace(/Scenario Outline:/, '').trim();
                            if (isUndefined(line)){return;}
                            var t = new TestCase(line, label, filePath, feature.path);
                            this.append(t);
                        });
                        Promise.resolve();
                    }));
                });
                return Promise.all(testsProms);
            }));
        });
        return Promise.all(featuresProms);
    }

    private scenarioInTestFile(scens: string[], filePath: string): Promise<any>{
        var featuresProms: Array<Thenable<any>> = [];
        scens?.forEach(scen => {
            var scenarioPath = filePath.slice(0,filePath.lastIndexOf('/'));
            var regarr = scen.match(/["|'][^, ].*["|']/g);
            if(isNull(regarr)){return;}
            var path = Array.from(regarr)[0].split(',')[0].replace(/['|"]/g, '').trim();
            var oldName = Array.from(regarr)[0].split(',')[1].replace(/['|"]/g, '').trim();
        
            regarr = scen.match(/def\s{1,}\w*\s*\(/g);
            var newName = regarr?.toString().replace('def', '').replace('(', '').trim();
        
            path.match(/\.\.\//g)?.forEach( rep => {
                scenarioPath = scenarioPath.slice(0,scenarioPath.lastIndexOf('/'));
            });

            var pathToAppend =  path.match(/\/[^\.].*\//);
            scenarioPath += pathToAppend;
            var relPattern = new vscode.RelativePattern(scenarioPath,  '**/*.feature');
            featuresProms.push(vscode.workspace.findFiles(relPattern).then(features =>{
                var testsProms: Array<Thenable<void>> = [];
                features.forEach(feature =>{
                    testsProms.push(bdd_funcs.get_doc_from_path(feature.path).then(td =>{
                        var text = td.getText();
                        const rx = RegExp('(Scenario:|Scenario Outline:)\\s*'+oldName, 'g');
                        var tests = text.match(rx);
                        tests?.forEach(test=>{
                            var line = text.slice(0, text.indexOf(test)).match(/\n/g)?.length;
                            var label = test.replace(/Scenario:/, '')
                                .replace(/Scenario Outline:/, '').trim();
                            if(label !== oldName){return;}
                            if (isUndefined(line)){return;}
                            if(isUndefined(newName)){return;}
                            var t = new TestCase(line, label, filePath, feature.path, newName);
                            this.append(t);
                        });
                        Promise.resolve([]);
                    }));

                });
                return Promise.all(testsProms);
            }));
        });
        return Promise.all(featuresProms);
    }
}

export function waitfor_discoverTests() {
    var pool = new testPool();
    pool.discoverTests().then( x=>{
        var tests = pool.tests;
        tests.forEach(x=>{
            console.log('label:', x.label);
            console.log('feature:', x.feature);
            console.log('featurePath:', x.featurePath);
            console.log('name:', x.name);
            console.log('testPath:', x.testPath);
            console.log('testDir:', x.testDir);
            console.log('line:', x.line);
            console.log('testFile:', x.testFile);
            console.log('isBdd:', x.isBdd);
            console.log('\n');
        });

    });

}


export class TestCase {
    public name: string = '';

    constructor(
        public line: number,
        public label: string,
        public testPath: string,
        public featurePath: string | undefined = undefined,
        public funcName: string | undefined = undefined,

    ){
        if(!isUndefined(funcName)){
            this.name = funcName;
        } else {
            this.name = this.isBdd?bdd_funcs.format_test_name(label):label; 
        }
    }

    get isBdd(): boolean{
		if (isUndefined(this.featurePath)) {return false;}
		return true;
    }
    
    get testFile(): string{
        var fname: string =  this.testPath.split('/').slice(-1)[0];
        return fname;
    }
    
    get feature(): string | undefined{
        if(isUndefined(this.featurePath)){return undefined;}
        var fname: string =  this.featurePath.split('/').slice(-1)[0];
        return fname;
    }

    get testDir(): string{
        return this.testPath.replace(this.testFile, '');
	}
}


