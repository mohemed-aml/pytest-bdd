<h1>
 PYTEST-BDD UNOFFICIAL README

 pytest-bdd extension
</h1>


## Features
 - ### Syntax Highlighting for feature files
 - ### Auto Completions for BDD steps while editing a feature file
 - ### Redirecting from the feature bdd step to the step definition function by clicking ctr+shift+down
 - ### Run any bdd scenario directly from the feature file by clicking ctr+shift+r (also available with no bdd tests)
 - ### Debug any scenario directly from the feature file by clicking ctr+shift+t (also available with no bdd tests)![Demo](https://gitlab.com/vtenentes/pytest-bdd/-/raw/master/media/demo.gif?raw=true)


 - ### Integrated Test explorer: ![Demo](https://gitlab.com/vtenentes/pytest-bdd/-/raw/master/media/demoExplorer.gif?raw=true)
 - ### Test explorer: Run/Debug tests by selecting folders, python test files, feature files or single scenarios
 - ### Test explorer: Redirect from the test explorer item to the file
 - ### Test explorer: Check last output by clicking an item (not available for debugging)
 - ### Test explorer: Option to show only BDD scenarios

 - ### Find bdd step decorator references (right click -> Bdd: Find References). Results are shown in 'BDD References' view container

 - ### Create Step Definition  ![Demo](https://gitlab.com/vtenentes/pytest-bdd/-/raw/master/media/demoCreateStepDef.gif?raw=true) 
## Requirements
 - ### Python (ms-python.python) addon installed
 - ### Disable any "gherkin", "cucumber" related addons

 - ### BDD tests should follow this structure:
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

 - ### Restart vscode after installing this extension
 - ### The extension is activated when a feature or python file is opened

## Extension Settings
 - ### Add the following setting to your json settings file:
        "editor.semanticTokenColorCustomizations": {
            "enabled": true, // enable for all themes
        },


## Themes tested
 - ### Darcula Pycharm with Light GUI
 - ### Darcula Pycharm with Dark GUI
 - ### Light (Visual Studio)
 - ### Light+ (default light)
 - ### Dark (Visual Studio)
 - ### Dark+ (default dark)


 Enjoy!
