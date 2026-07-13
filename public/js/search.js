// ============================================================================
// search.js — Search & Filter Module
// ============================================================================

const Search = {

  /** @type {string} The current search query string */
  currentQuery: '',

  /** @type {string} The currently selected category filter */
  currentCategory: 'All',

  /** @type {HTMLInputElement|null} Reference to the #searchInput element */
  searchInput: null,

  /** @type {HTMLSelectElement|null} Reference to the #categoryFilter element */
  categoryFilter: null,

  /** @type {HTMLElement|null} Reference to the #searchClear button */
  clearButton: null,

  // --------------------------------------------------------------------------
  // Initialization
  // --------------------------------------------------------------------------

  /**
   * Initialize the search module. Gets DOM references and sets up
   * event listeners for real-time search, category filtering, and
   * keyboard shortcuts.
   */
  init() {
    this.searchInput = document.getElementById('searchInput');
    this.categoryFilter = document.getElementById('categoryFilter');
    this.clearButton = document.getElementById('searchClear');

    if (this.searchInput) {
      // Debounced real-time search as user types
      const debouncedSearch = Utils.debounce(() => {
        this.performSearch();
      }, 300);
      this.searchInput.addEventListener('input', debouncedSearch);
    }

    if (this.categoryFilter) {
      this.categoryFilter.addEventListener('change', () => {
        this.performSearch();
      });
    }

    const sortOrder = document.getElementById('sortOrder');
    if (sortOrder) {
      sortOrder.addEventListener('change', () => {
        this.performSearch();
      });
    }

    if (this.clearButton) {
      this.clearButton.addEventListener('click', () => {
        this.clear();
      });
    }

    // Keyboard shortcut: Ctrl+F focuses the search input
    document.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key === 'f') {
        if (this.searchInput) {
          e.preventDefault();
          this.searchInput.focus();
        }
      }
    });

    // Populate the category filter dropdown with available categories
    this.populateCategoryFilter();
  },

  // --------------------------------------------------------------------------
  // Search Execution
  // --------------------------------------------------------------------------

  /**
   * Perform the search and category filter. Reads values from the input
   * elements, filters the data, and re-renders the tree with results.
   */
  performSearch() {
    const query = this.searchInput ? this.searchInput.value.trim() : '';
    const category = this.categoryFilter ? this.categoryFilter.value : 'All';

    this.currentQuery = query;
    this.currentCategory = category;

    // Show/hide the clear button based on whether a query exists
    if (this.clearButton) {
      this.clearButton.style.display = query.length > 0 ? 'inline-flex' : 'none';
    }

    // If no filters active, render all data
    if (!query && category === 'All') {
      Tree.render();
      this.updateResultCount(null);
      return;
    }

    let filteredEmails = null;

    // Apply text search
    if (query) {
      filteredEmails = Data.search(query);
    } else {
      filteredEmails = Data.getAllEmails();
    }

    // Apply category filter on top of search results
    if (category !== 'All') {
      filteredEmails = this.filterByCategory(filteredEmails, category);
    }

    // Render the filtered results
    Tree.render(filteredEmails);
    this.updateResultCount(filteredEmails);
  },

  /**
   * Filter an array of emails by category. Returns emails that match the
   * category directly or have child accounts matching the category.
   * @param {Array} emails  - The emails to filter.
   * @param {string} category - The category to filter by.
   * @returns {Array} Filtered emails with only matching accounts.
   */
  filterByCategory(emails, category) {
    if (!emails) return [];

    return emails.reduce((results, email) => {
      const emailMatches = email.category === category;
      const matchingAccounts = (email.accounts || []).filter(
        (a) => a.category === category
      );

      if (emailMatches) {
        // Email itself matches — include with all its accounts
        results.push({ ...email, accounts: [...(email.accounts || [])] });
      } else if (matchingAccounts.length > 0) {
        // Only some accounts match — include email with those accounts
        results.push({ ...email, accounts: matchingAccounts });
      }

      return results;
    }, []);
  },

  // --------------------------------------------------------------------------
  // Clear
  // --------------------------------------------------------------------------

  /**
   * Clear all search and filter criteria. Resets input values and
   * re-renders the full tree.
   */
  clear() {
    if (this.searchInput) {
      this.searchInput.value = '';
    }
    if (this.categoryFilter) {
      this.categoryFilter.value = 'All';
    }
    if (this.clearButton) {
      this.clearButton.style.display = 'none';
    }

    this.currentQuery = '';
    this.currentCategory = 'All';

    Tree.render();
    this.updateResultCount(null);
  },

  // --------------------------------------------------------------------------
  // Highlight Matches
  // --------------------------------------------------------------------------

  /**
   * Wraps matching substrings in highlight <mark> tags for display.
   * Performs case-insensitive matching.
   * @param {string} text  - The raw text to process.
   * @param {string} query - The search query to highlight.
   * @returns {string} HTML string with matching portions wrapped in <mark> tags.
   */
  highlightMatches(text, query) {
    if (!text) return '';

    const escaped = Utils.escapeHtml(text);

    if (!query || !query.trim()) {
      return escaped;
    }

    // Escape special regex characters in the query
    const escapedQuery = query.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`(${escapedQuery})`, 'gi');

    return escaped.replace(regex, '<mark class="highlight">$1</mark>');
  },

  // --------------------------------------------------------------------------
  // Category Filter Population
  // --------------------------------------------------------------------------

  /**
   * Populates the category filter dropdown with all unique categories
   * from the data store, plus the default categories list.
   * Includes 'All' as the first option.
   */
  populateCategoryFilter() {
    if (!this.categoryFilter) return;

    // Collect unique categories from data and defaults
    const categories = new Set();
    const defaultCategories = Utils.getDefaultCategories();
    defaultCategories.forEach((cat) => categories.add(cat));

    // Also include any custom categories from existing data
    const emails = Data.getAllEmails();
    emails.forEach((email) => {
      if (email.category) categories.add(email.category);
      if (email.accounts) {
        email.accounts.forEach((account) => {
          if (account.category) categories.add(account.category);
        });
      }
    });

    // Build option elements
    let optionsHtml = '<option value="All">All Categories</option>';
    const sortedCategories = Array.from(categories).sort();
    sortedCategories.forEach((cat) => {
      const escapedCat = Utils.escapeHtml(cat);
      const icon = Utils.getCategoryIcon(cat);
      optionsHtml += `<option value="${escapedCat}">${icon} ${escapedCat}</option>`;
    });

    this.categoryFilter.innerHTML = optionsHtml;

    // Restore the previously selected category if still valid
    if (this.currentCategory !== 'All') {
      this.categoryFilter.value = this.currentCategory;
    }
  },

  // --------------------------------------------------------------------------
  // Result Count Display
  // --------------------------------------------------------------------------

  /**
   * Updates a result count indicator when search/filter is active.
   * @param {Array|null} results - The filtered results, or null if no filter active.
   */
  updateResultCount(results) {
    const countEl = document.getElementById('searchResultCount');
    if (!countEl) return;

    if (results === null) {
      // No active search — hide the count
      countEl.style.display = 'none';
      countEl.textContent = '';
    } else {
      // Show how many emails matched
      const emailCount = results.length;
      let accountCount = 0;
      results.forEach((e) => {
        accountCount += (e.accounts || []).length;
      });

      countEl.style.display = 'inline';
      countEl.textContent = `${emailCount} email${emailCount !== 1 ? 's' : ''}, ${accountCount} account${accountCount !== 1 ? 's' : ''} found`;
    }
  }
};
