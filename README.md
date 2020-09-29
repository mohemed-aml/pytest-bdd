<h1>
 PYTEST-BDD UNOFFICIAL README

 pytest-bdd extension
</h1>

<h2>Quick Start</h2>
<ul>
 <li> <h2> The extension is activated when a feature or python file is opened </h2></li> 
</ul>

<h2>Features</h2>
<ul>
  <li> <h2> Syntax Highlighting for feature files </h2></li> 
  <li> <h2> Auto Completions for BDD steps while editing a feature file </h2></li> 
  <li> <h2> Redirecting from the feature bdd step to the step definition function (right click, Bdd->Step Definition) by clicking ctr+shift+down </h2></li> 
  <li> <h2> Run any bdd scenario directly from the feature file (right click, Bdd-> Run Scenario) by clicking ctr+shift+r (also available with no bdd tests) </h2></li> 
  <li> <h2> Debug any scenario directly from the feature file (right click, Bdd-> Debug Scenario) by clicking ctr+shift+t (also available with no bdd tests) </h2></li> 
  <img src="https://gitlab.com/vtenentes/pytest-bdd/-/raw/master/media/demo.gif?raw=true" alt="Demo">

  <li> <h2> Integrated Test explorer: </h2></li> 
  <ul>
    <li> <h3> Test explorer: Run/Debug tests by selecting folders, python test files, feature files or single scenarios</h3></li>
    <li> <h3>Test explorer: Redirect from the test explorer item to the file</h3></li>
    <li> <h3>Test explorer: Check last output by clicking an item (not available for debugging)</h3></li>
    <li> <h3>Test explorer: Option to show only BDD scenarios</h3></li>
    <img src="https://gitlab.com/vtenentes/pytest-bdd/-/raw/master/media/demoExplorer.gif?raw=true" alt="Demo">
  </ul>

  <li> <h2>Find bdd step decorator references (right click,  Bdd-> Find References). Results are shown in 'BDD References' view container </h2></li> 

  <li> <h2> Delete Pytest Cache in workspace (Ctr+Shift+p, Bdd-> Delete Pytest Cache Files). This commands works only if the default terminal is "Windows PowerShell" </h2></li> 

  <li> <h2> Create Step Definition  (right click, Bdd-> Create Step).  <br> 
        Use the following setting to set your parser (default value is "Parser")  </h2>

     "PytestBdd.parser": "cfparse"
  <img src="https://gitlab.com/vtenentes/pytest-bdd/-/raw/master/media/demoCreateStepDef.gif?raw=true" alt="Demo">



  </li> 
</ul>

<h2> Requirements </h2>
<ul>
 <li> <h2> Python (ms-python.python) addon installed </h2></li> 
 <li> <h2> Disable any "gherkin", "cucumber" related addons </h2></li> 
 <li> <h2>  BDD tests should follow this structure: </h2></li> 


        rootdir\
                example1\
                        features\
                                my_feature_1.feature
                                my_feature_2.feature
                        step_defs\
                                my_steps_1_steps.py (must end with '_steps.py')
                                my_steps_2_steps.py
                        test_run_my_features.py (must start with 'test_' and to include the features, scenarios("./features/"))
                        __init__.py
 <li> <h2>  Restart vscode after installing this extension </h2></li> 
</ul>


<h2> Extension Settings </h2>
<ul>
 <li> <h2> Add the following setting to your json settings file: </h2></li> 

        "editor.semanticTokenColorCustomizations": {
            "enabled": true, // enable for all themes
        },

 </ul>


<h2> Themes tested </h2>
<ul>
 <li> <h2> Darcula Pycharm with Light GUI </h2></li> 
 <li> <h2>  Darcula Pycharm with Dark GUI </h2></li> 
 <li> <h2> Light (Visual Studio) </h2></li> 
 <li> <h2>  Light+ (default light) </h2></li> 
 <li> <h2> Dark (Visual Studio) </h2></li> 
 <li> <h2> Dark+ (default dark) </h2></li> 


 </ul>


<h2> Enjoy! </h2>

