/**
 * String Utilities Module
 * Common string manipulation functions
 */

function capitalize(str) {
  if (typeof str !== 'string') {
    throw new TypeError('Input must be a string');
  }
  if (str.length === 0) return '';
  return str.charAt(0).toUpperCase() + str.slice(1).toLowerCase();
}

function reverseString(str) {
  if (typeof str !== 'string') {
    throw new TypeError('Input must be a string');
  }
  return str.split('').reverse().join('');
}

function isPalindrome(str) {
  if (typeof str !== 'string') {
    throw new TypeError('Input must be a string');
  }
  const cleaned = str.toLowerCase().replace(/[^a-z0-9]/g, '');
  return cleaned === cleaned.split('').reverse().join('');
}

function truncate(str, maxLength) {
  if (typeof str !== 'string') {
    throw new TypeError('Input must be a string');
  }
  if (typeof maxLength !== 'number' || maxLength < 0) {
    throw new TypeError('maxLength must be a positive number');
  }
  if (str.length <= maxLength) return str;
  return str.slice(0, maxLength) + '...';
}

function countWords(str) {
  if (typeof str !== 'string') {
    throw new TypeError('Input must be a string');
  }
  if (str.trim().length === 0) return 0;
  return str.trim().split(/\s+/).length;
}

module.exports = { capitalize, reverseString, isPalindrome, truncate, countWords };
