import { RangeSetBuilder, EditorState } from "@codemirror/state";
import {
	Decoration,
	DecorationSet,
	EditorView,
	PluginSpec,
	PluginValue,
	ViewPlugin,
	ViewUpdate,
} from "@codemirror/view";
import { customTagParserField } from "./CustomTagStateField";
import { SyntaxNodeRef } from "@lezer/common";
import { editorLivePreviewField, livePreviewState } from "obsidian";
import { settingsFacet } from "../settings/SettingsFacet";
import { CustomTagsSettings } from "../settings/CustomTagsSettings";

class CustomTagViewPlugin implements PluginValue {
	decorations: DecorationSet;
	notLivePreview: boolean;

	constructor(view: EditorView) {
		this.decorations = this.buildDecorations(view);
	}

	update(update: ViewUpdate) {
		if (!isLivePreview(update.state)) {
			if (this.decorations.size > 0) {
				this.decorations = new RangeSetBuilder<Decoration>().finish();
			}
			this.notLivePreview = true;
			return;
		}

		if (this.notLivePreview) {
			this.notLivePreview = false;
			this.decorations = this.buildDecorations(update.view);
			return;
		}

		const selectionChanged = update.selectionSet && !update.view.plugin(livePreviewState)?.mousedown;

		if (update.docChanged || update.viewportChanged || selectionChanged) {
			this.decorations = this.buildDecorations(update.view);
		}
	}

	destroy() { }

	buildDecorations(view: EditorView): DecorationSet {
		const builder = new RangeSetBuilder<Decoration>();

		for (let { from, to } of view.visibleRanges) {
			view.state.field(customTagParserField).tree.iterate({
				from,
				to,
				enter(node) {
					if (node.type.name == "CustomTag") {
						return true;
					}

					if (node.type.name != "Expression") {
						return false;
					}

					try { 
						handleExpression(node, builder, view.state); 
					} catch {
						return true;
					}

					return false;
				},
			});
		}

		return builder.finish();
	}
}

function isLivePreview(state: EditorState): boolean {
	return state.field(editorLivePreviewField).valueOf();
}

function handleExpression(ExpressionNode: SyntaxNodeRef, builder: RangeSetBuilder<Decoration>, state: EditorState) {
	const from = ExpressionNode.from;
	const to = ExpressionNode.to;
	let isOpen = false;
	let currentTagName = '';

	const stateFrom = state.selection.main.from;
	const stateTo = state.selection.main.to;
	const cursorInside = stateFrom <= to && stateTo >= from;

	// Get settings from state
	const settings = state.facet(settingsFacet);
	
	// Debug: Log settings to check if they're being updated
	console.log('ViewPlugin settings:', settings);

	ExpressionNode.node.toTree().iterate({
		enter(node) {
			switch (node.type.name) {
				case "RMarker":
					// {/tagname}
					if (!cursorInside) {
						builder.add(node.from + from, node.to + from, 
							Decoration.replace({ widget: null, block: false }));
					}
					isOpen = false;
					return true;

				case "DtLeft":
					// {tagname} - extract tag name from the text
					const openTagText = state.sliceDoc(from + node.from, from + node.to);
					const tagMatch = openTagText.match(/\{([^}]+)\}/);
					currentTagName = tagMatch ? tagMatch[1] : '';
					
					if (!cursorInside) {
						builder.add(node.from + from, node.to + from, 
							Decoration.replace({ widget: null, block: false }));
					}
					isOpen = true;
					return true;

				case "Word":
					if (isOpen && currentTagName) {
						// Find the CSS class for this tag name
						const tagConfig = settings.tags.find(tag => tag.enabled && tag.name === currentTagName);
						const className = tagConfig ? tagConfig.className : `custom-${currentTagName}`;
						
						builder.add(node.from + from, node.to + from, 
							Decoration.mark({ class: className }));
					}
					return false;

				case "Expression":
					return true;

				default:
					break;
			}
		},
	});
}

const pluginSpec: PluginSpec<CustomTagViewPlugin> = {
	decorations: (value: CustomTagViewPlugin) => value.decorations,
};

export const customTagViewPlugin = ViewPlugin.fromClass(
	CustomTagViewPlugin,
	pluginSpec
);