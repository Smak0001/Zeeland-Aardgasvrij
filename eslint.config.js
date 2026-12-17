// ESLint: vangt fouten zoals ongebruikte imports, namen die niet bestaan en fouten in Vue-templates.
// Draai met `npm run lint`; de GitHub-controle doet dat ook bij elke push.
import js from '@eslint/js'
import vue from 'eslint-plugin-vue'
import globals from 'globals'

export default [
  { ignores: ['dist/', 'node_modules/', 'data/', 'public/'] },
  js.configs.recommended,
  ...vue.configs['flat/recommended'],
  {
    files: ['src/**/*.{js,vue}'],
    languageOptions: { globals: globals.browser },
  },
  {
    files: ['scripts/**/*.mjs', 'tests/**/*.js', 'eslint.config.js', 'vite.config.js'],
    languageOptions: { globals: globals.node },
  },
  {
    rules: {
      'no-unused-vars': ['error', { args: 'none' }],
      // De bestaande opmaak van de templates houden we aan; daar gaat deze controle niet over.
      'vue/max-attributes-per-line': 'off',
      'vue/singleline-html-element-content-newline': 'off',
      'vue/multiline-html-element-content-newline': 'off',
      'vue/html-self-closing': 'off',
      'vue/html-closing-bracket-newline': 'off',
      'vue/html-indent': 'off',
      // De componenten van de kansenkaart krijgen de toestand uit useKansenkaart als prop `kaart`
      // en passen die aan (filters, selectie). De toestand zelf mag veranderen; het object
      // vervangen mag niet. shallowOnly controleert precies dat.
      'vue/no-mutating-props': ['error', { shallowOnly: true }],
      // Paginanamen als HomePagina zijn één woord met een hoofdletter in het midden; dat is prima.
      'vue/multi-word-component-names': 'off',
    },
  },
]
