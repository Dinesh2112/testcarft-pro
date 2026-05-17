/**
 * Array Helper Module
 * Utility functions for array operations
 */

function flatten(arr) {
  if (!Array.isArray(arr)) {
    throw new TypeError('Input must be an array');
  }
  return arr.reduce((acc, val) => 
    Array.isArray(val) ? acc.concat(flatten(val)) : acc.concat(val), []);
}

function unique(arr) {
  if (!Array.isArray(arr)) {
    throw new TypeError('Input must be an array');
  }
  return [...new Set(arr)];
}

function chunk(arr, size) {
  if (!Array.isArray(arr)) {
    throw new TypeError('Input must be an array');
  }
  if (typeof size !== 'number' || size <= 0) {
    throw new TypeError('Size must be a positive number');
  }
  const result = [];
  for (let i = 0; i < arr.length; i += size) {
    result.push(arr.slice(i, i + size));
  }
  return result;
}

function groupBy(arr, key) {
  if (!Array.isArray(arr)) {
    throw new TypeError('Input must be an array');
  }
  return arr.reduce((groups, item) => {
    const group = item[key] || 'undefined';
    groups[group] = groups[group] || [];
    groups[group].push(item);
    return groups;
  }, {});
}

function intersection(arr1, arr2) {
  if (!Array.isArray(arr1) || !Array.isArray(arr2)) {
    throw new TypeError('Both inputs must be arrays');
  }
  return arr1.filter(item => arr2.includes(item));
}

module.exports = { flatten, unique, chunk, groupBy, intersection };
