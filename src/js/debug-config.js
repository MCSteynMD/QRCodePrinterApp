// Debug Configuration for Development
// This file can be included in development builds to enable debug logging

(function() {
  'use strict';
  
  // Override DEBUG setting for development
  if (typeof window !== 'undefined') {
    window.DEBUG = true;
    console.log('Debug mode enabled for development');
  }
})();
