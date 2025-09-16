import { buildParserFile } from '@lezer/generator'
import { readFileSync, writeFileSync } from 'fs'

// Build the parser from grammar
const grammarFile = 'src/rendering/language/customTagLanguage.grammar'
const parserFile = 'src/rendering/language/customTagLanguageParser.js'

try {
	const grammar = readFileSync(grammarFile, 'utf8')
	const result = buildParserFile(grammar, {
		fileName: grammarFile,
		includeNames: true
	})
	
	writeFileSync(parserFile, result.parser)
	
	if (result.terms) {
		writeFileSync('src/rendering/language/customTagLanguageParser.terms.js', result.terms)
	}
	
	console.log('Parser built successfully!')
} catch (error) {
	console.error('Error building parser:', error)
	process.exit(1)
}