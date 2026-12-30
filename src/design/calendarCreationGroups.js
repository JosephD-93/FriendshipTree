// Stable, semantic creation hierarchy shared by the labelled and icon menus.
export const creationGroups=[{label:"Plan",keys:["event","task","school","shopping"]},{label:"Log",keys:["journal","photo","watch","food"]},{label:"Health & activity",keys:["workout","symptom","private"]},{label:"Travel & imports",keys:["travel","ai-inbox"]}];
export const quickCreationGroups=favourites=>[["event",["school","travel"]],["task",["shopping"]],["journal",["photo","watch"]],["food",favourites],["workout",[]],["symptom",["private"]],["ai-inbox",[]]];
