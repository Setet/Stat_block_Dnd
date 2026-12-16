const fileInput = document.getElementById('file');
const urlInput = document.getElementById('urlInput');
const loadUrlBtn = document.getElementById('loadUrl');
const buildBtn = document.getElementById('build');
const printBtn = document.getElementById('printBtn');
const statusEl = document.getElementById('status');
const preview = document.getElementById('preview');
const empty = document.getElementById('empty');
const previewBox = document.getElementById('previewBox');
const previewScaler = document.getElementById('previewScaler');
const candidateList = document.getElementById('candidateList');
const checkAllBtn = document.getElementById('checkAll');
const uncheckAllBtn = document.getElementById('uncheckAll');
const removeSelectedBtn = document.getElementById('removeSelected');

let resultHtml = '';
let candidates = [];
let currentPagesCount = 1;