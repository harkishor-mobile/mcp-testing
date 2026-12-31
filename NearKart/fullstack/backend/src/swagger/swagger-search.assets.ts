/**
 * Self-hosted, CSP-safe Swagger UI Global Search assets (NK-8).
 * Served from /api/docs/swagger-global-search.js and .css (same-origin, zero CDN).
 * Searches across ALL OpenAPI tags, endpoint paths, operation summaries, descriptions,
 * and HTTP methods from the already-loaded OpenAPI document with zero extra backend API calls.
 */
export const SWAGGER_GLOBAL_SEARCH_CSS = `
.nk-swagger-search {
  position: relative;
  margin: 16px 0 20px;
  padding: 14px 16px;
  background: #f8fafc;
  border: 1px solid #cbd5e1;
  border-radius: 8px;
  font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif;
}
.nk-swagger-search-row {
  display: flex;
  gap: 8px;
  align-items: center;
}
.nk-swagger-search-input {
  flex: 1;
  padding: 10px 12px;
  font-size: 14px;
  border: 1px solid #94a3b8;
  border-radius: 6px;
  background: #ffffff;
  color: #0f172a;
}
.nk-swagger-search-input:focus {
  outline: 2px solid #1f4e46;
  outline-offset: 1px;
  border-color: #1f4e46;
}
.nk-swagger-search-clear {
  padding: 9px 14px;
  font-size: 13px;
  font-weight: 600;
  color: #1e293b;
  background: #e2e8f0;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  cursor: pointer;
}
.nk-swagger-search-clear:hover {
  background: #cbd5e1;
}
.nk-swagger-search-meta {
  margin-top: 8px;
  font-size: 12px;
  color: #475569;
}
.nk-swagger-search-results {
  margin-top: 10px;
  max-height: 360px;
  overflow-y: auto;
  border: 1px solid #cbd5e1;
  border-radius: 6px;
  background: #ffffff;
}
.nk-swagger-search-item {
  display: flex;
  align-items: flex-start;
  gap: 10px;
  width: 100%;
  text-align: left;
  padding: 10px 12px;
  border: none;
  border-bottom: 1px solid #f1f5f9;
  background: #ffffff;
  cursor: pointer;
}
.nk-swagger-search-item:last-child {
  border-bottom: none;
}
.nk-swagger-search-item:hover {
  background: #f0fdfa;
}
.nk-method-badge {
  display: inline-block;
  min-width: 58px;
  text-align: center;
  padding: 2px 6px;
  border-radius: 4px;
  font-size: 11px;
  font-weight: 700;
  text-transform: uppercase;
  color: #ffffff;
  background: #475569;
}
.nk-method-get { background: #2563eb; }
.nk-method-post { background: #16a34a; }
.nk-method-put { background: #d97706; }
.nk-method-patch { background: #0d9488; }
.nk-method-delete { background: #dc2626; }
.nk-item-body {
  display: flex;
  flex-direction: column;
  gap: 2px;
  min-width: 0;
}
.nk-item-top {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
  align-items: center;
}
.nk-item-path {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 13px;
  font-weight: 600;
  color: #0f172a;
}
.nk-item-tag {
  font-size: 11px;
  font-weight: 600;
  padding: 1px 7px;
  border-radius: 999px;
  background: #e2e8f0;
  color: #334155;
}
.nk-item-summary {
  font-size: 12px;
  color: #475569;
}
.nk-swagger-highlight {
  box-shadow: 0 0 0 3px #1f4e46 !important;
  transition: box-shadow 0.3s ease;
}
`;

export const SWAGGER_GLOBAL_SEARCH_JS = `
(function () {
  var HTTP_METHODS = ['get', 'post', 'put', 'patch', 'delete', 'options', 'head'];
  var cachedEntries = null;

  function escapeHtml(str) {
    return String(str || '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function buildIndexFromSpec(spec) {
    var entries = [];
    var paths = (spec && spec.paths) || {};
    Object.keys(paths).forEach(function (pathKey) {
      var item = paths[pathKey] || {};
      HTTP_METHODS.forEach(function (method) {
        var op = item[method];
        if (!op) return;
        var tags = Array.isArray(op.tags) && op.tags.length > 0 ? op.tags : ['default'];
        var summary = op.summary || '';
        var description = op.description || '';
        var operationId = op.operationId || '';
        tags.forEach(function (tag) {
          var haystack = [tag, method, pathKey, summary, description, operationId]
            .join(' ')
            .toLowerCase();
          entries.push({
            tag: tag,
            method: method,
            path: pathKey,
            summary: summary,
            description: description,
            operationId: operationId,
            haystack: haystack
          });
        });
      });
    });
    return entries;
  }

  function loadEntries() {
    if (cachedEntries) return Promise.resolve(cachedEntries);
    return fetch('/api/docs-json')
      .then(function (r) { return r.json(); })
      .then(function (spec) {
        cachedEntries = buildIndexFromSpec(spec);
        return cachedEntries;
      });
  }

  function findOperationBlock(entry) {
    var opblocks = document.querySelectorAll('.opblock');
    for (var i = 0; i < opblocks.length; i += 1) {
      var el = opblocks[i];
      var mEl = el.querySelector('.opblock-summary-method');
      var pEl = el.querySelector('.opblock-summary-path');
      var m = mEl ? mEl.textContent.trim().toLowerCase() : '';
      var p = pEl ? (pEl.getAttribute('data-path') || pEl.textContent.trim()) : '';
      if (m === entry.method && p === entry.path) {
        return el;
      }
    }
    return null;
  }

  function navigateToEntry(entry) {
    // 1. Expand matching tag section if collapsed.
    var tagSections = document.querySelectorAll('.opblock-tag-section');
    for (var i = 0; i < tagSections.length; i += 1) {
      var sec = tagSections[i];
      var header = sec.querySelector('.opblock-tag');
      var tagAttr = header ? (header.getAttribute('data-tag') || header.textContent.trim()) : '';
      if (tagAttr === entry.tag && !sec.classList.contains('is-open')) {
        header.click();
      }
    }

    // 2. Wait briefly for React to render expanded tag section, then expand & scroll to operation.
    setTimeout(function () {
      var block = findOperationBlock(entry);
      if (!block) return;
      if (!block.classList.contains('is-open')) {
        var btn = block.querySelector('.opblock-summary-control') || block.querySelector('.opblock-summary');
        if (btn) btn.click();
      }
      block.scrollIntoView({ behavior: 'smooth', block: 'center' });
      block.classList.add('nk-swagger-highlight');
      setTimeout(function () { block.classList.remove('nk-swagger-highlight'); }, 2200);
    }, 120);
  }

  function mountSearchBar() {
    if (document.getElementById('nk-swagger-search-root')) return true;
    var anchor =
      document.querySelector('.swagger-ui .information-container') ||
      document.querySelector('.swagger-ui .wrapper');
    if (!anchor) return false;

    var container = document.createElement('div');
    container.id = 'nk-swagger-search-root';
    container.className = 'nk-swagger-search wrapper';
    container.innerHTML =
      '<div class="nk-swagger-search-row">' +
        '<input id="nk-swagger-search-input" class="nk-swagger-search-input" type="search" ' +
          'placeholder="Search all endpoints by tag, path, summary, or description (e.g. booking, webhook, stripe, cancel, availability)..." ' +
          'aria-label="Global API endpoint search" />' +
        '<button id="nk-swagger-search-clear" class="nk-swagger-search-clear" type="button">Clear</button>' +
      '</div>' +
      '<div id="nk-swagger-search-meta" class="nk-swagger-search-meta"></div>' +
      '<div id="nk-swagger-search-results" class="nk-swagger-search-results" hidden></div>';

    anchor.insertAdjacentElement('afterend', container);

    var input = document.getElementById('nk-swagger-search-input');
    var clearBtn = document.getElementById('nk-swagger-search-clear');
    var meta = document.getElementById('nk-swagger-search-meta');
    var resultsEl = document.getElementById('nk-swagger-search-results');

    function clearSearch() {
      input.value = '';
      meta.textContent = '';
      resultsEl.innerHTML = '';
      resultsEl.hidden = true;
    }

    function renderMatches(query) {
      var trimmed = (query || '').trim().toLowerCase();
      if (!trimmed) {
        clearSearch();
        return;
      }

      loadEntries().then(function (entries) {
        var matches = entries.filter(function (e) {
          return e.haystack.indexOf(trimmed) !== -1;
        });

        meta.textContent = matches.length + ' matching endpoint(s) for "' + query.trim() + '"';
        if (matches.length === 0) {
          resultsEl.innerHTML = '<div style="padding:12px;font-size:13px;color:#64748b;">No endpoints match this search.</div>';
          resultsEl.hidden = false;
          return;
        }

        resultsEl.innerHTML = matches.map(function (m, idx) {
          return (
            '<button type="button" class="nk-swagger-search-item" data-idx="' + idx + '">' +
              '<span class="nk-method-badge nk-method-' + escapeHtml(m.method) + '">' + escapeHtml(m.method) + '</span>' +
              '<span class="nk-item-body">' +
                '<span class="nk-item-top">' +
                  '<span class="nk-item-path">' + escapeHtml(m.path) + '</span>' +
                  '<span class="nk-item-tag">' + escapeHtml(m.tag) + '</span>' +
                '</span>' +
                '<span class="nk-item-summary">' + escapeHtml(m.summary || m.description) + '</span>' +
              '</span>' +
            '</button>'
          );
        }).join('');
        resultsEl.hidden = false;

        var buttons = resultsEl.querySelectorAll('.nk-swagger-search-item');
        buttons.forEach(function (btn) {
          btn.addEventListener('click', function () {
            var idx = Number(btn.getAttribute('data-idx'));
            if (matches[idx]) navigateToEntry(matches[idx]);
          });
        });
      });
    }

    input.addEventListener('input', function () { renderMatches(input.value); });
    clearBtn.addEventListener('click', clearSearch);
    loadEntries();
    return true;
  }

  var attempts = 0;
  var timer = setInterval(function () {
    attempts += 1;
    if (mountSearchBar() || attempts > 80) {
      clearInterval(timer);
    }
  }, 150);
})();
`;
