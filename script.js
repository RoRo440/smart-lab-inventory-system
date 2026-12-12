
/* =====================================
   SMART LAB - INVENTORY MANAGEMENT
   Version 1.1
===================================== */

const STORAGE_KEY = "smartLabInventory";

let materials = loadMaterials();
let editingId = null;

// Demo data: loaded only on first visit
function loadMaterials() {
    const saved = localStorage.getItem(STORAGE_KEY);

    if (saved !== null) {
        try {
            const parsed = JSON.parse(saved);
            return Array.isArray(parsed) ? parsed : [];
        } catch {
            return [];
        }
    }

    const demoData = [
        {
            id: "demo-1",
            name: "Glucose Reagent",
            code: "GLU-001",
            category: "Reagent",
            batch: "GLU-A01",
            quantity: 45,
            unit: "Bottles",
            minStock: 10,
            expiry: "2027-02-15"
        },
        {
            id: "demo-2",
            name: "Urea Reagent",
            code: "URE-001",
            category: "Reagent",
            batch: "URE-B01",
            quantity: 12,
            unit: "Kits",
            minStock: 5,
            expiry: "2026-12-25"
        },
        {
            id: "demo-3",
            name: "EDTA Tubes",
            code: "EDT-001",
            category: "Consumable",
            batch: "EDT-C01",
            quantity: 8,
            unit: "Boxes",
            minStock: 10,
            expiry: "2027-03-15"
        },
        {
            id: "demo-4",
            name: "Control Serum",
            code: "CTL-001",
            category: "Control",
            batch: "CTL-D01",
            quantity: 6,
            unit: "Vials",
            minStock: 3,
            expiry: "2026-12-01"
        }
    ];

    localStorage.setItem(STORAGE_KEY, JSON.stringify(demoData));
    return demoData;
}

// Save inventory in browser storage
function saveMaterials() {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(materials));
}

// Prevent HTML injection in displayed values
function escapeHTML(value) {
    return String(value).replace(/[&<>"']/g, function (char) {
        const entities = {
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#039;"
        };
        return entities[char];
    });
}

// Calculate remaining days using local calendar dates
function daysUntilExpiry(dateString) {
    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const parts = dateString.split("-").map(Number);
    const expiry = new Date(parts[0], parts[1] - 1, parts[2]);
    expiry.setHours(0, 0, 0, 0);

    return Math.round((expiry - today) / 86400000);
}

// Get expiration status for a batch
function getExpiryStatus(item) {
    const days = daysUntilExpiry(item.expiry);

    if (days < 0) {
        return { label: "Expired", className: "danger", days };
    }

    if (days <= 30) {
        return { label: "Expiring Soon", className: "warning", days };
    }

    return { label: "Available", className: "success", days };
}

// Calculate usable stock for each material
function getMaterialStock(code) {
    const batches = materials.filter(item => item.code === code);

    const usableQuantity = batches.reduce((total, item) => {
        return getExpiryStatus(item).days < 0
            ? total
            : total + Number(item.quantity);
    }, 0);

    const minimum = Math.max(
        0,
        ...batches.map(item => Number(item.minStock))
    );

    return { usableQuantity, minimum };
}

// Format date for display
function formatDate(dateString) {
    const parts = dateString.split("-").map(Number);
    return new Date(parts[0], parts[1] - 1, parts[2])
        .toLocaleDateString("en-GB", {
            day: "2-digit",
            month: "short",
            year: "numeric"
        });
}

// Render inventory table
function renderInventory() {
    const table = document.getElementById("inventoryTable");
    const search = document.getElementById("searchInput")
        .value.toLowerCase().trim();

    const filtered = materials.filter(item => {
        const searchable = [
            item.name,
            item.code,
            item.category,
            item.batch
        ].join(" ").toLowerCase();

        return searchable.includes(search);
    });

    table.innerHTML = "";

    filtered.forEach(item => {
        const expiryStatus = getExpiryStatus(item);
        const stock = getMaterialStock(item.code);

        let statusHTML = `
            <span class="badge ${expiryStatus.className}">
                ${expiryStatus.label}
            </span>
        `;

        if (expiryStatus.days >= 0 &&
            stock.usableQuantity <= stock.minimum) {
            statusHTML = `
                <span class="badge danger">Low Stock</span>
                ${expiryStatus.days <= 30
                    ? `<br><span class="badge warning">Expiring Soon</span>`
                    : ""}
            `;
        }

        const row = document.createElement("tr");

        row.innerHTML = `
            <td>${escapeHTML(item.name)}</td>
            <td>${escapeHTML(item.code)}</td>
            <td>${escapeHTML(item.category)}</td>
            <td>${escapeHTML(item.batch)}</td>
            <td>${Number(item.quantity)} ${escapeHTML(item.unit)}</td>
            <td>${formatDate(item.expiry)}</td>
            <td>${statusHTML}</td>
            <td>
                <div class="action-buttons">
                    <button class="action-btn"
                        data-action="edit"
                        data-id="${escapeHTML(item.id)}">
                        Edit
                    </button>
                    <button class="action-btn delete"
                        data-action="delete"
                        data-id="${escapeHTML(item.id)}">
                        Delete
                    </button>
                </div>
            </td>
        `;

        table.appendChild(row);
    });

    document.getElementById("recordCount").textContent =
        `${filtered.length} of ${materials.length} batches`;

    document.getElementById("emptyMessage").hidden =
        filtered.length !== 0;
}

// Update dashboard statistics
function updateDashboard() {
    const uniqueCodes = new Set(materials.map(item => item.code));

    const expiring = materials.filter(item => {
        const days = daysUntilExpiry(item.expiry);
        return days >= 0 && days <= 30;
    });

    const expired = materials.filter(item =>
        daysUntilExpiry(item.expiry) < 0
    );

    const lowStock = [...uniqueCodes].filter(code => {
        const stock = getMaterialStock(code);
        return stock.usableQuantity <= stock.minimum;
    });

    document.getElementById("totalMaterials").textContent =
        uniqueCodes.size;

    document.getElementById("expiringMaterials").textContent =
        expiring.length;

    document.getElementById("expiredMaterials").textContent =
        expired.length;

    document.getElementById("lowStock").textContent =
        lowStock.length;
}

// Display expiration alerts
function renderAlerts() {
    const container = document.getElementById("expirationAlerts");

    const alerts = materials
        .map(item => ({
            ...item,
            status: getExpiryStatus(item)
        }))
        .filter(item =>
            item.status.days < 0 || item.status.days <= 30
        )
        .sort((a, b) => a.status.days - b.status.days);

    if (alerts.length === 0) {
        container.innerHTML =
            '<p class="empty-message">No expiration alerts.</p>';
        return;
    }

    container.innerHTML = alerts.map(item => {
        const expired = item.status.days < 0;

        return `
            <div class="alert-item">
                <span class="alert-dot ${expired ? "red" : ""}"></span>
                <div>
                    <strong>${escapeHTML(item.name)}</strong>
                    <p>
                        Batch: ${escapeHTML(item.batch)}
                        | Expiry: ${formatDate(item.expiry)}
                    </p>
                </div>
                <span class="badge ${item.status.className}">
                    ${expired
                        ? "Expired"
                        : `${item.status.days} days left`}
                </span>
            </div>
        `;
    }).join("");
}

// Refresh all displayed information
function refreshDashboard() {
    renderInventory();
    updateDashboard();
    renderAlerts();
}

// Modal controls
const modal = document.getElementById("materialModal");
const form = document.getElementById("materialForm");

function openModal(item = null) {
    form.reset();
    document.getElementById("formError").textContent = "";

    editingId = item ? item.id : null;

    document.getElementById("modalTitle").textContent =
        item ? "Edit Material Batch" : "Add New Material";

    document.getElementById("saveMaterialBtn").textContent =
        item ? "Update Material" : "Save Material";

    if (item) {
        document.getElementById("materialName").value = item.name;
        document.getElementById("materialCode").value = item.code;
        document.getElementById("category").value = item.category;
        document.getElementById("batchNumber").value = item.batch;
        document.getElementById("quantity").value = item.quantity;
        document.getElementById("unit").value = item.unit;
        document.getElementById("minStock").value = item.minStock;
        document.getElementById("expiryDate").value = item.expiry;
    }

    modal.hidden = false;
    document.getElementById("materialName").focus();
}

function closeModal() {
    modal.hidden = true;
    editingId = null;
    form.reset();
    document.getElementById("formError").textContent = "";
}

document.getElementById("addMaterialBtn")
    .addEventListener("click", () => openModal());

document.getElementById("closeModal")
    .addEventListener("click", closeModal);

document.getElementById("cancelModal")
    .addEventListener("click", closeModal);

modal.addEventListener("click", event => {
    if (event.target === modal) closeModal();
});

document.addEventListener("keydown", event => {
    if (event.key === "Escape" && !modal.hidden) {
        closeModal();
    }
});

// Save new material or update an existing batch
form.addEventListener("submit", function (event) {
    event.preventDefault();

    const item = {
        id: editingId || "batch-" + Date.now(),
        name: document.getElementById("materialName")
            .value.trim(),
        code: document.getElementById("materialCode")
            .value.trim().toUpperCase(),
        category: document.getElementById("category").value,
        batch: document.getElementById("batchNumber")
            .value.trim().toUpperCase(),
        quantity: Number(document.getElementById("quantity").value),
        unit: document.getElementById("unit").value,
        minStock: Number(document.getElementById("minStock").value),
        expiry: document.getElementById("expiryDate").value
    };

    const error = document.getElementById("formError");

    if (item.quantity < 0 || item.minStock < 0 ||
        !Number.isInteger(item.quantity) ||
        !Number.isInteger(item.minStock)) {
        error.textContent =
            "Quantity and minimum stock must be non-negative whole numbers.";
        return;
    }

    if (!item.name || !item.code || !item.batch ||
        !item.category || !item.unit || !item.expiry) {
        error.textContent = "Please complete all required fields.";
        return;
    }

    const duplicate = materials.some(existing =>
        existing.code.toLowerCase() === item.code.toLowerCase() &&
        existing.batch.toLowerCase() === item.batch.toLowerCase() &&
        existing.id !== editingId
    );

    if (duplicate) {
        error.textContent =
            "This batch number already exists for this material code.";
        return;
    }

    if (editingId) {
        materials = materials.map(existing =>
            existing.id === editingId ? item : existing
        );
    } else {
        materials.push(item);
    }

    saveMaterials();
    refreshDashboard();
    closeModal();
});

// Edit and delete actions
document.getElementById("inventoryTable")
    .addEventListener("click", function (event) {

        const button = event.target.closest("button[data-action]");
        if (!button) return;

        const id = button.dataset.id;
        const item = materials.find(entry => entry.id === id);

        if (!item) return;

        if (button.dataset.action === "edit") {
            openModal(item);
        }

        if (button.dataset.action === "delete") {
            const confirmed = confirm(
                `Delete ${item.name} - Batch ${item.batch}?`
            );

            if (!confirmed) return;

            materials = materials.filter(entry => entry.id !== id);
            saveMaterials();
            refreshDashboard();
        }
    });

// Search inventory
document.getElementById("searchInput")
    .addEventListener("input", renderInventory);

// Sidebar active navigation
document.querySelectorAll(".nav-link").forEach(link => {
    link.addEventListener("click", function () {
        document.querySelectorAll(".nav-link")
            .forEach(item => item.classList.remove("active"));

        this.classList.add("active");
    });
});

// Initial page rendering
refreshDashboard();

console.log("Smart Lab Inventory Management loaded.");

/* =====================================
   FEFO STOCK DISPENSING
===================================== */

const DISPENSING_STORAGE_KEY = "smartLabDispensingHistory";

// Load dispensing history
function loadDispensingHistory() {
    try {
        const saved = localStorage.getItem(DISPENSING_STORAGE_KEY);
        const parsed = saved ? JSON.parse(saved) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

let dispensingHistory = loadDispensingHistory();

// Save dispensing history
function saveDispensingHistory() {
    localStorage.setItem(
        DISPENSING_STORAGE_KEY,
        JSON.stringify(dispensingHistory)
    );
}

// Fill FEFO material list
function renderFefoMaterials() {
    const select = document.getElementById("fefoMaterial");
    const previousValue = select.value;

    const uniqueMaterials = [];

    materials.forEach(item => {
        if (!uniqueMaterials.some(entry => entry.code === item.code)) {
            uniqueMaterials.push(item);
        }
    });

    select.innerHTML = '<option value="">Select a material</option>';

    uniqueMaterials.forEach(item => {
        const option = document.createElement("option");
        option.value = item.code;
        option.textContent = `${item.name} (${item.code})`;
        select.appendChild(option);
    });

    if (uniqueMaterials.some(item => item.code === previousValue)) {
        select.value = previousValue;
    }
}

// Display dispensing history
function renderDispensingHistory() {
    const table = document.getElementById("dispensingHistoryTable");
    const emptyMessage = document.getElementById("emptyHistoryMessage");

    table.innerHTML = "";

    dispensingHistory.slice().reverse().forEach(record => {
        const row = document.createElement("tr");

        row.innerHTML = `
            <td>${escapeHTML(record.date)}</td>
            <td>${escapeHTML(record.name)}</td>
            <td>${escapeHTML(record.code)}</td>
            <td>${escapeHTML(record.batch)}</td>
            <td>${Number(record.quantity)} ${escapeHTML(record.unit)}</td>
        `;

        table.appendChild(row);
    });

    emptyMessage.hidden = dispensingHistory.length !== 0;
}

// Show FEFO dispensing results
function showFefoResults(allocations) {
    const results = document.getElementById("fefoResults");
    const details = document.getElementById("fefoResultDetails");

    details.innerHTML = allocations.map(item => `
        <div class="fefo-result-item">
            <strong>${escapeHTML(item.name)}</strong>
            <p>
                Batch: ${escapeHTML(item.batch)}
                | Quantity dispensed: ${Number(item.quantity)}
                ${escapeHTML(item.unit)}
            </p>
        </div>
    `).join("");

    results.hidden = false;
}

// Dispense stock using FEFO
document.getElementById("dispenseBtn")
    .addEventListener("click", function () {

        const materialCode =
            document.getElementById("fefoMaterial").value;

        const requestedQuantity =
            Number(document.getElementById("fefoQuantity").value);

        const message = document.getElementById("fefoMessage");
        const results = document.getElementById("fefoResults");

        message.textContent = "";
        results.hidden = true;

        // Validate input
        if (!materialCode) {
            message.textContent = "Please select a material.";
            return;
        }

        if (!Number.isInteger(requestedQuantity) ||
            requestedQuantity <= 0) {
            message.textContent =
                "Enter a valid positive whole number.";
            return;
        }

        // Get available, non-expired batches
        const availableBatches = materials
            .filter(item =>
                item.code === materialCode &&
                Number(item.quantity) > 0 &&
                daysUntilExpiry(item.expiry) >= 0
            )
            .sort((a, b) =>
                a.expiry.localeCompare(b.expiry)
            );

        // Check total available quantity before dispensing
        const totalAvailable = availableBatches.reduce(
            (total, item) => total + Number(item.quantity),
            0
        );

        if (totalAvailable < requestedQuantity) {
            message.textContent =
                `Insufficient stock. Available: ${totalAvailable}. Requested: ${requestedQuantity}.`;
            return;
        }

        // Distribute dispensing quantity using FEFO
        let remainingQuantity = requestedQuantity;
        const allocations = [];

        for (const batch of availableBatches) {
            if (remainingQuantity === 0) break;

            const batchQuantity = Number(batch.quantity);
            const dispensedQuantity = Math.min(
                batchQuantity,
                remainingQuantity
            );

            batch.quantity -= dispensedQuantity;
            remainingQuantity -= dispensedQuantity;

            allocations.push({
                name: batch.name,
                code: batch.code,
                batch: batch.batch,
                quantity: dispensedQuantity,
                unit: batch.unit
            });
        }

        // Save inventory changes
        saveMaterials();

        // Record each batch allocation
        const operationDate = new Date().toLocaleString();

        allocations.forEach(item => {
            dispensingHistory.push({
                ...item,
                date: operationDate
            });
        });

        saveDispensingHistory();

        // Refresh the interface
        refreshDashboard();
        renderFefoMaterials();
        renderDispensingHistory();
        showFefoResults(allocations);

        document.getElementById("fefoQuantity").value = "";

        message.textContent =
            `Successfully dispensed ${requestedQuantity} units using FEFO.`;
    });

// Initial FEFO rendering
renderFefoMaterials();
renderDispensingHistory();

/* =====================================
   PURCHASE ORDERS MANAGEMENT
===================================== */

const PURCHASE_STORAGE_KEY = "smartLabPurchaseOrders";

// Load saved purchase orders
function loadPurchaseOrders() {
    try {
        const saved = localStorage.getItem(PURCHASE_STORAGE_KEY);
        const parsed = saved ? JSON.parse(saved) : [];
        return Array.isArray(parsed) ? parsed : [];
    } catch {
        return [];
    }
}

let purchaseOrders = loadPurchaseOrders();

// Save purchase orders
function savePurchaseOrders() {
    localStorage.setItem(
        PURCHASE_STORAGE_KEY,
        JSON.stringify(purchaseOrders)
    );
}

// Fill purchase material dropdown
function renderPurchaseMaterials() {
    const select = document.getElementById("purchaseMaterial");
    const previousValue = select.value;

    const uniqueMaterials = [];

    materials.forEach(item => {
        if (!uniqueMaterials.some(entry => entry.code === item.code)) {
            uniqueMaterials.push(item);
        }
    });

    select.innerHTML =
        '<option value="">Select a material</option>';

    uniqueMaterials.forEach(item => {
        const option = document.createElement("option");
        option.value = item.code;
        option.textContent = `${item.name} (${item.code})`;
        select.appendChild(option);
    });

    if (uniqueMaterials.some(item => item.code === previousValue)) {
        select.value = previousValue;
    }
}

// Display purchase orders
function renderPurchaseOrders() {
    const table = document.getElementById("purchaseOrdersTable");
    const emptyMessage =
        document.getElementById("emptyPurchaseMessage");

    table.innerHTML = "";

    purchaseOrders.slice().reverse().forEach(order => {
        const row = document.createElement("tr");

        row.innerHTML = `
            <td>${escapeHTML(order.date)}</td>
            <td>${escapeHTML(order.name)}</td>
            <td>${escapeHTML(order.code)}</td>
            <td>${Number(order.quantity)} ${escapeHTML(order.unit)}</td>
            <td>${escapeHTML(order.supplier)}</td>
            <td>
                <span class="badge warning">
                    ${escapeHTML(order.status)}
                </span>
            </td>
        `;

        table.appendChild(row);
    });

    emptyMessage.hidden = purchaseOrders.length !== 0;
}

// Create a purchase draft
document.getElementById("createPurchaseBtn")
    .addEventListener("click", function () {

        const code =
            document.getElementById("purchaseMaterial").value;

        const quantity =
            Number(document.getElementById("purchaseQuantity").value);

        const supplier =
            document.getElementById("purchaseSupplier").value.trim();

        const message =
            document.getElementById("purchaseMessage");

        message.textContent = "";

        if (!code) {
            message.textContent = "Please select a material.";
            return;
        }

        if (!Number.isInteger(quantity) || quantity <= 0) {
            message.textContent =
                "Enter a valid positive whole number.";
            return;
        }

        const material = materials.find(item => item.code === code);

        if (!material) {
            message.textContent = "Material not found.";
            return;
        }

        const order = {
            id: "PO-" + Date.now(),
            date: new Date().toLocaleString(),
            name: material.name,
            code: material.code,
            quantity: quantity,
            unit: material.unit,
            supplier: supplier || "Not specified",
            status: "Draft"
        };

        purchaseOrders.push(order);

        savePurchaseOrders();
        renderPurchaseOrders();

        document.getElementById("purchaseQuantity").value = "";
        document.getElementById("purchaseSupplier").value = "";

        message.textContent =
            "Purchase draft created successfully.";
    });

// Initial purchase orders rendering
renderPurchaseMaterials();
renderPurchaseOrders();

console.log("Purchase Orders Management loaded.");

/* =====================================
   INVENTORY REPORTS
===================================== */

// Generate inventory reports
function renderReports() {

    const totalBatches = materials.length;

    // Calculate usable stock
    const availableQuantity = materials.reduce((total, item) => {
        return daysUntilExpiry(item.expiry) >= 0
            ? total + Number(item.quantity)
            : total;
    }, 0);

    // Count expired batches
    const expiredBatches = materials.filter(item =>
        daysUntilExpiry(item.expiry) < 0
    ).length;

    // Count batches expiring within 30 days
    const expiringBatches = materials.filter(item => {
        const days = daysUntilExpiry(item.expiry);
        return days >= 0 && days <= 30;
    }).length;

    // Get unique material codes
    const uniqueCodes = [...new Set(
        materials.map(item => item.code)
    )];

    // Count materials with low stock
    const lowStockMaterials = uniqueCodes.filter(code => {
        const stock = getMaterialStock(code);
        return stock.usableQuantity <= stock.minimum;
    }).length;

    // Update report statistics
    document.getElementById("reportTotalBatches").textContent =
        totalBatches;

    document.getElementById("reportAvailableQuantity").textContent =
        availableQuantity;

    document.getElementById("reportExpired").textContent =
        expiredBatches;

    document.getElementById("reportExpiring").textContent =
        expiringBatches;

    document.getElementById("reportLowStock").textContent =
        lowStockMaterials;

    document.getElementById("reportDispensing").textContent =
        dispensingHistory.length;

    document.getElementById("reportPendingPurchases").textContent =
        purchaseOrders.filter(order =>
            order.status === "Draft"
        ).length;

    // Display material status details
    const table = document.getElementById("reportDetailsTable");
    const emptyMessage = document.getElementById("emptyReportMessage");

    table.innerHTML = "";

    uniqueCodes.forEach(code => {

        const item = materials.find(material =>
            material.code === code
        );

        const stock = getMaterialStock(code);

        let status = "Healthy";
        let statusClass = "success";

        if (stock.usableQuantity <= 0) {
            status = "Out of Stock";
            statusClass = "danger";
        } else if (stock.usableQuantity <= stock.minimum) {
            status = "Low Stock";
            statusClass = "warning";
        }

        const row = document.createElement("tr");

        row.innerHTML = `
            <td>${escapeHTML(item.name)}</td>
            <td>${escapeHTML(code)}</td>
            <td>${stock.usableQuantity}</td>
            <td>${stock.minimum}</td>
            <td>
                <span class="badge ${statusClass}">
                    ${status}
                </span>
            </td>
        `;

        table.appendChild(row);
    });

    emptyMessage.hidden = uniqueCodes.length !== 0;
}

// Refresh reports when requested
document.getElementById("refreshReportsBtn")
    .addEventListener("click", renderReports);

// Initial reports rendering
renderReports();

console.log("Inventory Reports loaded.");

/* =====================================
   SYSTEM SETTINGS
===================================== */

const SETTINGS_STORAGE_KEY = "smartLabSettings";

// Default settings
const defaultSettings = {
    labName: "Smart Lab",
    managerName: ""
};

// Load saved settings
function loadSettings() {
    try {
        const saved = localStorage.getItem(SETTINGS_STORAGE_KEY);

        if (saved) {
            const parsed = JSON.parse(saved);

            return {
                labName: typeof parsed.labName === "string"
                    ? parsed.labName
                    : defaultSettings.labName,

                managerName: typeof parsed.managerName === "string"
                    ? parsed.managerName
                    : defaultSettings.managerName
            };
        }
    } catch (error) {
        console.error("Unable to load settings:", error);
    }

    return { ...defaultSettings };
}

let systemSettings = loadSettings();

// Save settings
function saveSettings() {
    localStorage.setItem(
        SETTINGS_STORAGE_KEY,
        JSON.stringify(systemSettings)
    );
}

// Display saved settings in the form
function renderSettings() {
    document.getElementById("settingLabName").value =
        systemSettings.labName;

    document.getElementById("settingManagerName").value =
        systemSettings.managerName;
}

// Update dashboard welcome message
function updateWelcomeMessage() {
    const welcome = document.querySelector(".welcome-banner");

    if (!welcome) return;

    const heading = welcome.querySelector("h1");

    if (heading) {
        heading.textContent =
            `Welcome to ${systemSettings.labName}`;
    }
}

// Save settings when the form is submitted
document.getElementById("settingsForm")
    .addEventListener("submit", function (event) {

        event.preventDefault();

        const labName =
            document.getElementById("settingLabName").value.trim();

        const managerName =
            document.getElementById("settingManagerName").value.trim();

        const message =
            document.getElementById("settingsMessage");

        if (!labName || !managerName) {
            message.textContent =
                "Please complete all settings fields.";
            return;
        }

        systemSettings = {
            labName: labName,
            managerName: managerName
        };

        saveSettings();
        updateWelcomeMessage();

        message.textContent =
            "Settings saved successfully.";
    });

// Initial settings rendering
renderSettings();
updateWelcomeMessage();

console.log("System Settings loaded.");





