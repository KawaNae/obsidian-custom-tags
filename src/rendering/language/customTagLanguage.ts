import { parser } from './customTagLanguageParser.js';
import { LRLanguage, LanguageSupport } from '@codemirror/language';

export const customTagLanguage = LRLanguage.define({
	name: 'customTagLanguage',
	parser: parser.configure({}),
});

export function customTagSupport() {
	return new LanguageSupport(customTagLanguage);
}