    (function () {
      const repairServices = [
        {
          id: 'diag',
          category: 'board',
          name: 'Full Diagnostic & Fault Report',
          price: 250,
          turnaround: 'Same day',
          desc: 'Complete hardware, power rail, and thermal inspection with itemized quote.'
        },
        {
          id: 'screen',
          category: 'hardware',
          name: 'LCD / IPS Screen Replacement',
          price: 1850,
          turnaround: '1–2 days',
          desc: 'Replacement for cracked, dead-pixel, or flickering laptop displays.'
        },
        {
          id: 'battery',
          category: 'hardware',
          name: 'Battery & DC Jack Replacement',
          price: 950,
          turnaround: 'Same day',
          desc: 'OEM-grade battery swap and loose charging port repair.'
        },
        {
          id: 'board',
          category: 'board',
          name: 'Motherboard Micro-Soldering',
          price: 1500,
          turnaround: '2–4 days',
          desc: 'No-power, shorted IC, and liquid-damage board-level restoration.'
        },
        {
          id: 'thermal',
          category: 'hardware',
          name: 'Thermal Repaste & Fan Service',
          price: 450,
          turnaround: 'Same day',
          desc: 'Deep dust extraction, heatsink cleaning, and high-conductivity paste.'
        },
        {
          id: 'upgrade',
          category: 'software',
          name: 'NVMe SSD / RAM Upgrade & OS',
          price: 1100,
          turnaround: 'Same day',
          desc: 'Speed boost with SSD migration, fresh OS setup, and driver tuning.'
        }
      ];

      const symptomGuides = {
        power: {
          title: 'Likely Power Rail or Charging Circuit Fault',
          advice: 'Recommended: Full Diagnostic & Fault Report or Motherboard Micro-Soldering. Avoid repeatedly plugging in a shorted charger.'
        },
        screen: {
          title: 'Display Panel or eDP Cable Issue',
          advice: 'Recommended: LCD / IPS Screen Replacement (typical turnaround: 1–2 days).'
        },
        heat: {
          title: 'Blocked Cooling Fins & Dried Thermal Paste',
          advice: 'Recommended: Thermal Repaste & Fan Service (same-day service restores quiet cooling).'
        },
        slow: {
          title: 'Aging Mechanical Drive or Low Memory',
          advice: 'Recommended: NVMe SSD / RAM Upgrade & OS for up to 4x faster boot and app loading.'
        },
        spill: {
          title: 'Urgent Liquid Corrosion Risk',
          advice: 'Power off immediately and do not charge. Recommended: Motherboard Micro-Soldering & ultrasonic board cleaning.'
        }
      };

      let activeFilter = 'all';
      const selectedRepairIds = new Set();

      // Elements
      const servicesGrid = document.getElementById('repair-services-grid');
      const repairSummaryBar = document.getElementById('repair-summary-bar');
      const repairSummaryText = document.getElementById('repair-summary-text');
      const headerCartBadge = document.getElementById('header-cart-badge');
      const symptomSelect = document.getElementById('symptom-select');
      const symptomResult = document.getElementById('symptom-result');

      const hectaresRange = document.getElementById('hectares-range');
      const hectaresDisplay = document.getElementById('hectares-display');
      const speciesSelect = document.getElementById('species-select');
      const spacingSelect = document.getElementById('spacing-select');
      const calcSeedlings = document.getElementById('calc-seedlings');
      const calcDensity = document.getElementById('calc-density');
      const calcCost = document.getElementById('calc-cost');

      const tabTech = document.getElementById('tab-tech');
      const tabPine = document.getElementById('tab-pine');
      const formDivision = document.getElementById('form-division');
      const techFields = document.getElementById('tech-fields');
      const pineFields = document.getElementById('pine-fields');
      const requestNotes = document.getElementById('request-notes');
      const otasForm = document.getElementById('otas-form');
      const requestsList = document.getElementById('requests-list');
      const requestsCount = document.getElementById('requests-count');
      const confirmModal = document.getElementById('confirm-modal');
      const modalMessage = document.getElementById('modal-message');

      function renderRepairServices() {
        const filtered = activeFilter === 'all'
          ? repairServices
          : repairServices.filter((s) => s.category === activeFilter);

        servicesGrid.innerHTML = filtered.map((s) => {
          const isSelected = selectedRepairIds.has(s.id);
          return `
            <div class="p-5 rounded-2xl border ${isSelected ? 'border-blue-600 bg-blue-50/40 ring-1 ring-blue-600' : 'border-slate-200 bg-white'} flex flex-col justify-between transition-all shadow-sm">
              <div>
                <div class="flex items-start justify-between gap-2">
                  <h4 class="font-bold text-slate-900 text-base">${s.name}</h4>
                  <span class="shrink-0 text-xs font-semibold px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">${s.turnaround}</span>
                </div>
                <p class="mt-2 text-xs text-slate-600 leading-relaxed">${s.desc}</p>
              </div>
              <div class="mt-4 pt-3 border-t border-slate-100 flex items-center justify-between gap-2">
                <div>
                  <span class="text-xs text-slate-500">From</span>
                  <span class="ml-1 font-extrabold text-slate-900">ZMW ${s.price.toLocaleString()}</span>
                </div>
                <button type="button" data-service-id="${s.id}" class="toggle-service-btn px-3 py-1.5 rounded-xl text-xs font-semibold transition-colors ${isSelected ? 'bg-blue-600 text-white hover:bg-blue-700' : 'bg-slate-100 text-slate-800 hover:bg-slate-200'}">
                  ${isSelected ? 'Selected ✓' : 'Select'}
                </button>
              </div>
            </div>
          `;
        }).join('');

        updateRepairSummary();
      }

      function updateRepairSummary() {
        const count = selectedRepairIds.size;
        if (count === 0) {
          repairSummaryBar.classList.add('hidden');
          headerCartBadge.classList.add('hidden');
          return;
        }
        const selected = repairServices.filter((s) => selectedRepairIds.has(s.id));
        const total = selected.reduce((sum, s) => sum + s.price, 0);
        repairSummaryText.textContent = `${count} service${count > 1 ? 's' : ''} selected — Est. from ZMW ${total.toLocaleString()}`;
        repairSummaryBar.classList.remove('hidden');
        headerCartBadge.textContent = String(count);
        headerCartBadge.classList.remove('hidden');
      }

      servicesGrid.addEventListener('click', (e) => {
        const btn = e.target.closest('.toggle-service-btn');
        if (!btn) return;
        const id = btn.getAttribute('data-service-id');
        if (selectedRepairIds.has(id)) {
          selectedRepairIds.delete(id);
        } else {
          selectedRepairIds.add(id);
        }
        renderRepairServices();
      });

      document.getElementById('repair-filters').addEventListener('click', (e) => {
        const btn = e.target.closest('.repair-filter-btn');
        if (!btn) return;
        activeFilter = btn.getAttribute('data-filter');
        document.querySelectorAll('.repair-filter-btn').forEach((b) => {
          b.className = 'repair-filter-btn px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors';
        });
        btn.className = 'repair-filter-btn px-3.5 py-1.5 rounded-xl text-xs font-semibold bg-slate-900 text-white transition-colors';
        renderRepairServices();
      });

      document.getElementById('clear-repairs-btn').addEventListener('click', () => {
        selectedRepairIds.clear();
        renderRepairServices();
      });

      document.getElementById('book-repairs-btn').addEventListener('click', () => {
        switchFormDivision('tech');
        const names = repairServices
          .filter((s) => selectedRepairIds.has(s.id))
          .map((s) => `${s.name} (from ZMW ${s.price.toLocaleString()})`);
        requestNotes.value = `Selected laptop services:\n- ${names.join('\n- ')}`;
        document.getElementById('request-quote').scrollIntoView({ behavior: 'smooth' });
      });

      symptomSelect.addEventListener('change', () => {
        const val = symptomSelect.value;
        if (val === 'none' || !symptomGuides[val]) {
          symptomResult.classList.add('hidden');
          return;
        }
        const g = symptomGuides[val];
        symptomResult.innerHTML = `<div class="font-bold text-blue-900">${g.title}</div><div class="mt-1 text-xs text-slate-700">${g.advice}</div>`;
        symptomResult.classList.remove('hidden');
      });

      // Plantation Calculator
      function updatePlantationCalc() {
        const ha = Number(hectaresRange.value) || 1;
        const spacing = Number(spacingSelect.value) || 3;
        const pricePerSeedling = speciesSelect.value === 'oocarpa' ? 9 : 8;
        const basePerHa = Math.round(10000 / (spacing * spacing));
        const totalWithBuffer = Math.round(basePerHa * ha * 1.1);
        const totalCost = totalWithBuffer * pricePerSeedling;

        hectaresDisplay.textContent = `${ha} ha`;
        calcSeedlings.textContent = totalWithBuffer.toLocaleString();
        calcDensity.textContent = `${basePerHa.toLocaleString()} trees / ha base`;
        calcCost.textContent = `ZMW ${totalCost.toLocaleString()}`;
      }

      hectaresRange.addEventListener('input', updatePlantationCalc);
      speciesSelect.addEventListener('change', updatePlantationCalc);
      spacingSelect.addEventListener('change', updatePlantationCalc);

      document.getElementById('apply-plantation-btn').addEventListener('click', () => {
        switchFormDivision('pine');
        const ha = hectaresRange.value;
        const speciesName = speciesSelect.value === 'oocarpa' ? 'Pinus oocarpa' : 'Pinus kesiya';
        const spacing = spacingSelect.value;
        requestNotes.value = `Plantation Quote Specs: ${ha} hectares of ${speciesName} at ${spacing}m x ${spacing}m spacing (${calcSeedlings.textContent} seedlings incl. 10% buffer; est. ${calcCost.textContent}).`;
        document.getElementById('request-quote').scrollIntoView({ behavior: 'smooth' });
      });

      // Form Division Tabs
      function switchFormDivision(div) {
        if (div === 'pine') {
          formDivision.value = 'Pine Plantation';
          tabPine.className = 'px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors tab-active-pine';
          tabTech.className = 'px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 transition-colors';
          techFields.classList.add('hidden');
          pineFields.classList.remove('hidden');
        } else {
          formDivision.value = 'Laptop Repair';
          tabTech.className = 'px-3.5 py-1.5 rounded-lg text-xs font-semibold transition-colors tab-active-tech';
          tabPine.className = 'px-3.5 py-1.5 rounded-lg text-xs font-semibold text-slate-700 transition-colors';
          pineFields.classList.add('hidden');
          techFields.classList.remove('hidden');
        }
      }

      tabTech.addEventListener('click', () => switchFormDivision('tech'));
      tabPine.addEventListener('click', () => switchFormDivision('pine'));

      document.getElementById('header-quote-btn').addEventListener('click', () => {
        document.getElementById('request-quote').scrollIntoView({ behavior: 'smooth' });
      });

      // Mobile menu
      const mobileMenuBtn = document.getElementById('mobile-menu-btn');
      const mobileMenu = document.getElementById('mobile-menu');
      mobileMenuBtn.addEventListener('click', () => {
        mobileMenu.classList.toggle('hidden');
      });
      document.querySelectorAll('.mobile-nav-link').forEach((link) => {
        link.addEventListener('click', () => mobileMenu.classList.add('hidden'));
      });

      // ---- Requests: saved on the server, remembered on this device ----
      const STORE_KEY = 'otas.requests.v1';
      const requestsListEl = requestsList;
      const formError = document.getElementById('form-error');
      const submitBtn = document.getElementById('submit-form-btn');
      const trackForm = document.getElementById('track-form');
      const trackResult = document.getElementById('track-result');

      const STATUS_STYLES = {
        'Pending': 'bg-amber-100 text-amber-800',
        'In Progress': 'bg-blue-100 text-blue-800',
        'Completed': 'bg-emerald-100 text-emerald-800'
      };

      function loadMine() {
        try { return JSON.parse(localStorage.getItem(STORE_KEY)) || []; } catch (_) { return []; }
      }
      function saveMine() {
        try { localStorage.setItem(STORE_KEY, JSON.stringify(myRequests.slice(0, 20))); } catch (_) { /* storage unavailable */ }
      }
      let myRequests = loadMine();

      function el(tag, className, text) {
        const node = document.createElement(tag);
        if (className) node.className = className;
        if (text !== undefined) node.textContent = text;
        return node;
      }

      async function api(path, body) {
        const res = await fetch(path, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(body)
        });
        let data = {};
        try { data = await res.json(); } catch (_) { /* non-JSON error */ }
        if (!res.ok) throw new Error(data.error || 'Something went wrong. Please try again.');
        return data;
      }

      // All user-supplied text is inserted with textContent, never innerHTML.
      function renderRequests() {
        requestsCount.textContent = String(myRequests.length);
        requestsListEl.replaceChildren();
        if (myRequests.length === 0) {
          requestsListEl.appendChild(el('div', 'p-4 rounded-xl bg-slate-50 border border-dashed border-slate-200 text-slate-500 text-center text-xs',
            'No requests from this device yet. Submit the form to get a tracking reference.'));
          return;
        }
        myRequests.forEach((r) => {
          const card = el('div', 'p-3.5 rounded-xl border border-slate-200 bg-slate-50');
          const top = el('div', 'flex items-center justify-between gap-2');
          top.appendChild(el('span', 'font-bold text-slate-900 text-xs', r.ref));
          top.appendChild(el('span', 'text-[11px] font-semibold px-2 py-0.5 rounded-md ' + (STATUS_STYLES[r.status] || 'bg-slate-200 text-slate-700'), r.status || 'Pending'));
          card.appendChild(top);
          const meta = el('div', 'mt-1 flex items-center gap-2 text-[11px] text-slate-500');
          meta.appendChild(el('span', 'font-semibold ' + (r.division === 'Laptop Repair' ? 'text-blue-800' : 'text-emerald-800'), r.division));
          if (r.created_at) meta.appendChild(el('span', '', '• ' + r.created_at));
          card.appendChild(meta);
          card.appendChild(el('div', 'mt-1 text-xs text-slate-600 line-clamp-2', r.detail));
          requestsListEl.appendChild(card);
        });
      }

      async function refreshStatuses() {
        if (myRequests.length === 0) return;
        await Promise.all(myRequests.map(async (r) => {
          try {
            const data = await api('/api/track', { ref: r.ref, contact: r.contact });
            r.status = data.status;
          } catch (_) { /* leave the last known status */ }
        }));
        saveMine();
        renderRequests();
      }

      document.getElementById('refresh-requests-btn').addEventListener('click', refreshStatuses);

      function showFormError(msg) {
        formError.textContent = msg;
        formError.classList.toggle('hidden', !msg);
      }

      otasForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        showFormError('');
        const name = document.getElementById('customer-name').value.trim();
        const contact = document.getElementById('customer-contact').value.trim();
        const division = formDivision.value;
        if (!name || !contact) return;

        let detail;
        if (division === 'Laptop Repair') {
          const model = document.getElementById('laptop-model').value.trim() || 'General laptop repair';
          const date = document.getElementById('preferred-date').value;
          detail = date ? `${model} (drop-off ${date})` : model;
        } else {
          const loc = document.getElementById('pine-location').value.trim();
          detail = document.getElementById('pine-inquiry-type').value + (loc ? ` (${loc})` : '');
        }

        submitBtn.disabled = true;
        const originalLabel = submitBtn.textContent;
        submitBtn.textContent = 'Sending…';
        try {
          const data = await api('/api/requests', {
            name, contact, division, detail,
            notes: requestNotes.value.trim(),
            website: document.getElementById('website').value
          });
          myRequests.unshift({
            ref: data.ref, division: data.division || division, contact,
            detail: data.detail || detail, status: data.status || 'Pending', created_at: data.created_at || ''
          });
          saveMine();
          renderRequests();
          modalMessage.textContent = `Thank you, ${name}. Your ${division} request has been received. Your reference is ${data.ref} — keep it to track progress below. We will contact you on ${contact}.`;
          confirmModal.classList.remove('hidden');
          otasForm.reset();
          switchFormDivision(division === 'Pine Plantation' ? 'pine' : 'tech');
        } catch (err) {
          showFormError(err instanceof TypeError ? 'Could not reach the server. Check your connection and try again.' : err.message);
        } finally {
          submitBtn.disabled = false;
          submitBtn.textContent = originalLabel;
        }
      });

      trackForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const ref = document.getElementById('track-ref').value.trim();
        const contact = document.getElementById('track-contact').value.trim();
        trackResult.className = 'rounded-xl px-3.5 py-2.5 text-sm bg-slate-50 text-slate-600';
        trackResult.textContent = 'Checking…';
        try {
          const data = await api('/api/track', { ref, contact });
          trackResult.replaceChildren();
          trackResult.className = 'rounded-xl px-3.5 py-2.5 text-sm bg-slate-50 border border-slate-200 text-slate-700';
          const line = el('div', 'flex items-center justify-between gap-2');
          line.appendChild(el('span', 'font-bold text-slate-900', data.ref));
          line.appendChild(el('span', 'text-[11px] font-semibold px-2 py-0.5 rounded-md ' + (STATUS_STYLES[data.status] || 'bg-slate-200 text-slate-700'), data.status));
          trackResult.appendChild(line);
          trackResult.appendChild(el('div', 'mt-1 text-xs text-slate-600', `${data.division} • ${data.detail} • ${data.created_at}`));
        } catch (err) {
          trackResult.className = 'rounded-xl px-3.5 py-2.5 text-sm bg-red-50 border border-red-200 text-red-700';
          trackResult.textContent = err instanceof TypeError ? 'Could not reach the server. Please try again.' : err.message;
        }
      });

      document.getElementById('close-modal-btn').addEventListener('click', () => {
        confirmModal.classList.add('hidden');
      });
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') confirmModal.classList.add('hidden');
      });

      // Init
      const dateInput = document.getElementById('preferred-date');
      dateInput.min = new Date().toLocaleDateString('en-CA');
      renderRepairServices();
      updatePlantationCalc();
      renderRequests();
      refreshStatuses();
      if (window.lucide && typeof window.lucide.createIcons === 'function') {
        window.lucide.createIcons();
      }
    })();
