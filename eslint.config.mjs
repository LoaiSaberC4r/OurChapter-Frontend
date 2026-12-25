import js from '@eslint/js';
import ts from 'typescript-eslint';
import angular from 'angular-eslint';
import { defineConfig } from 'eslint/config';

export default defineConfig(
  {
    ignores: [
      'src/app/generated/**',
      '**/node_modules/**',
      'dist/**',
      '.angular/**',
      'tests/fixtures/backend/**',
    ],
  },
  {
    files: ['**/*.ts'],
    extends: [js.configs.recommended, ...ts.configs.recommended, ...angular.configs.tsRecommended],
    processor: angular.processInlineTemplates,
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-non-null-assertion': 'error',
      'no-restricted-properties': [
        'error',
        { property: 'innerHTML' },
        { property: 'outerHTML' },
        { property: 'insertAdjacentHTML' },
        { property: 'bypassSecurityTrustHtml' },
        { property: 'bypassSecurityTrustUrl' },
        { property: 'bypassSecurityTrustResourceUrl' },
      ],
      'no-eval': 'error',
      '@angular-eslint/component-selector': [
        'error',
        { type: 'element', prefix: 'oc', style: 'kebab-case' },
      ],
    },
  },
  {
    files: ['**/*.html'],
    extends: [...angular.configs.templateRecommended],
    rules: { '@angular-eslint/template/no-any': 'error' },
  },
);
