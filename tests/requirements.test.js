const assert = require('node:assert/strict');
require('../utils/requirement-parser.js');
const extract = globalThis.DeadlineRequirements.extract;
const items = extract('HOW TO APPLY\nInterested candidates should submit:\n1. An updated CV.\n2. Copies of academic qualifications or proof of current studies.\n3. Portfolio of websites or software projects (if available).\n4. GitHub profile or links to previous projects (if available).\nApplication Deadline: 1st December 2026');
assert.deepEqual(items.map(({text, optional}) => [text, optional]), [['Updated CV',false],['Academic qualifications or proof of studies',false],['Project portfolio',true],['GitHub profile or project links',true]]);
assert.equal(extract('Experience with GitHub and portfolio design').length,0);
assert.equal(extract('Required documents\nCV\nCV').length,1);
assert.equal(extract('Required documents\nCover letter\nClosing date: tomorrow\nGitHub').length,1);
console.log('Four requirement extraction tests passed.');
