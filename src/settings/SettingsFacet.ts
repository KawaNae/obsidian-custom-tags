import { Facet } from "@codemirror/state";
import { CustomTagsSettings } from './CustomTagsSettings';

export const settingsFacet = Facet.define<CustomTagsSettings, CustomTagsSettings>({
	combine: (values) => values[0] || { tags: [], version: "1.0.0" },
	compareInput: (a, b) => a === b,
});