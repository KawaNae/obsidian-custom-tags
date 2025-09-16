import { StateField } from "@codemirror/state";
import { parser } from "./language/customTagLanguageParser";
import { type ChangedRange, type Tree, TreeFragment } from '@lezer/common';
import { DocInput } from "@codemirror/language";
import { customTagLanguage } from "./language/customTagLanguage";

export const customTagParserField: StateField<{tree: Tree, fragment: readonly TreeFragment[]}> = StateField.define({
	create(state) {
		const parsedTree = customTagLanguage.parser.parse(state.doc.toString());
		
		return {
			tree: parsedTree, 
			fragment: TreeFragment.addTree(parsedTree)
		}
	},

	update(value, transaction) {
		if (!transaction.docChanged) {
			return value;
		}

		// Update the changed tree for anything that has changed
		const changed_ranges: ChangedRange[] = [];
		transaction.changes.iterChangedRanges((from, to, fromB, toB) =>
			changed_ranges.push({fromA: from, toA: to, fromB: fromB, toB: toB})
		);

		let fragments = TreeFragment.applyChanges(value.fragment, changed_ranges);
		const tree = customTagLanguage.parser.parse(new DocInput(transaction.state.doc), fragments);
		fragments = TreeFragment.addTree(tree, fragments);
		
		return {tree: tree, fragment: fragments}
	},
});