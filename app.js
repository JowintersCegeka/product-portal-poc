const permits = [];
const usedIds = new Set();
let recentlyIssuedPermitId = null;
let recentlyModifiedPermitId = null;
let recentlyModifiedContractId = null;
let recentlyCreatedContractId = null;
let contractCreationDraft = null;
const contractActiveTabs = new Map();
const contractPermitAdministratorDrafts = new Map();
const contractPermitAdministratorErrorMap = new Map();
const TOAST_DURATION_MS = 3600;

const places = ["Aarhus", "Odense", "Aalborg", "Esbjerg", "Randers", "Kolding", "Horsens", "Vejle", "Roskilde", "Herning", "Silkeborg", "Næstved", "Fredericia", "Viborg", "Køge", "Holstebro", "Slagelse", "Hillerød", "Svendborg", "Skagen", "Helsingør", "Ribe", "Thisted", "Nyborg"];
const contexts = ["Employees", "Visitors", "Residents", "Contractors", "Hotel guests", "Deliveries", "Students", "Patients", "Event staff", "Night parking", "Fleet", "Season ticket"];
const firstNames = ["anders", "mette", "lars", "sofie", "jens", "camilla", "søren", "ida", "mikkel", "line", "peter", "maria"];
const companies = ["group-jam.dk", "nordbyg.dk", "cegeka.com", "hotelfjord.dk", "kommune.dk", "havnen.dk", "q-park.dk"];
// Local DMR-shaped fixtures for this frontend-only prototype.
const dmrVehicles = [
  { model: { Color: "Grå", Brand: "VOLKSWAGEN", Model: "ID.4", Variant: "Pro Performance", Year: "2022" } },
  { model: { Color: "Sort", Brand: "TESLA", Model: "MODEL Y", Variant: "Long Range AWD", Year: "2023" } },
  { model: { Color: "Hvid", Brand: "TOYOTA", Model: "BZ4X", Variant: "Executive 71.4 kWh", Year: "2024" } },
  { model: { Color: "Blå", Brand: "VOLVO", Model: "EX30", Variant: "Single Motor Extended Range", Year: "2024" } },
  { model: { Color: "Sølv", Brand: "SKODA", Model: "ENYAQ", Variant: "80 iV", Year: "2022" } },
  { model: { Color: "Rød", Brand: "RENAULT", Model: "MEGANE E-TECH", Variant: "EV60 220 Techno", Year: "2023" } },
  { model: { Color: "Grøn", Brand: "POLESTAR", Model: "2", Variant: "Long range Dual motor", Year: "2023" } },
  { model: { Color: "Sort", Brand: "AUDI", Model: "Q4 E-TRON", Variant: "40 Advanced", Year: "2022" } },
  { model: { Color: "Hvid", Brand: "HYUNDAI", Model: "IONIQ 5", Variant: "77.4 kWh Long Range", Year: "2023" } },
  { model: { Color: "Grå", Brand: "BMW", Model: "iX1", Variant: "xDrive30", Year: "2024" } },
];
const DMR_UNAVAILABLE = "Vehicle data could not be retrieved from DMR.";

const pick = (list) => list[Math.floor(Math.random() * list.length)];
const randomInt = (min, max) => min + Math.floor(Math.random() * (max - min + 1));
const letters = "ABCDEFGHJKLMNPRSTUVXYZ";

function randomId() {
  let id;
  do {
    id = String(randomInt(100000, 999999));
  } while (usedIds.has(id));
  usedIds.add(id);
  return id;
}

function randomPlate() {
  const prefix = pick(letters) + pick(letters);
  return `${prefix}${randomInt(10000, 99999)}`;
}

function lookupDmrVehicle(plate) {
  if (plate === "AF54539") return dmrVehicles[0];

  const checksum = [...plate.toUpperCase()].reduce(
    (total, character, index) => total + character.charCodeAt(0) * (index + 1),
    0,
  );
  if (checksum % 9 === 0) return null;
  return dmrVehicles[checksum % dmrVehicles.length];
}

function vehicleLabel(vehicle) {
  if (!vehicle?.model) return DMR_UNAVAILABLE;

  const label = [
    vehicle.model.Color,
    vehicle.model.Brand,
    vehicle.model.Model,
    vehicle.model.Variant,
    vehicle.model.Year,
  ]
    .filter(Boolean)
    .join(" ");

  return label || DMR_UNAVAILABLE;
}

function confirmationLabel(permit) {
  const legacyConfirmation = permit.confirmation || "";
  const email = permit.email || (legacyConfirmation.includes("@") ? legacyConfirmation : "");
  const phone =
    permit.phoneNumber || (legacyConfirmation && !legacyConfirmation.includes("@") ? legacyConfirmation : "");
  return [email, phone].filter(Boolean).join(" / ") || "—";
}

function randomConfirmation(supportsSms) {
  if (supportsSms && Math.random() < 0.5) {
    return `+45 ${randomInt(20, 99)} ${randomInt(10, 99)} ${randomInt(10, 99)} ${randomInt(10, 99)}`;
  }
  return `${pick(firstNames).replace(/ø/g, "o")}${Math.random() < 0.5 ? "." + pick(firstNames).replace(/ø/g, "o") : randomInt(1, 99)}@${pick(companies)}`;
}

function formatDateObject(date) {
  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(date.getDate())}/${pad(date.getMonth() + 1)}/${date.getFullYear()}`;
}

function formatMetadataDate(date) {
  const pad = (value) => String(value).padStart(2, "0");
  return `${formatDateObject(date)} ${pad(date.getHours())}:${pad(date.getMinutes())}`;
}

function randomPermit() {
  const now = new Date();
  const dayMs = 86400000;
  const kind = Math.random();
  let start;
  let end = null;
  let status;

  if (kind < 0.25) {
    start = new Date(now.getTime() - randomInt(60, 700) * dayMs);
    end = new Date(now.getTime() - randomInt(1, 50) * dayMs);
    status = "Expired";
  } else if (kind < 0.4) {
    start = new Date(now.getTime() + randomInt(1, 300) * dayMs);
    end = Math.random() < 0.5 ? new Date(start.getTime() + randomInt(30, 500) * dayMs) : null;
    status = "Scheduled";
  } else {
    start = new Date(now.getTime() - randomInt(1, 500) * dayMs);
    end = Math.random() < 0.5 ? new Date(now.getTime() + randomInt(1, 500) * dayMs) : null;
    status = "Active";
  }

  const plate = randomPlate();
  const createdOn = new Date(now.getTime() - randomInt(0, 365) * dayMs);
  const supportsSms = Math.random() < 0.5;

  return {
    id: randomId(),
    plate,
    vehicle: lookupDmrVehicle(plate),
    supportsSms,
    product: `${pick(contexts)} ${pick(places)}`,
    confirmation: randomConfirmation(supportsSms),
    validityStart: formatDateObject(start),
    validityEnd: end ? formatDateObject(end) : "",
    status,
    createdOn: formatMetadataDate(createdOn),
    lastChanged: formatMetadataDate(createdOn),
    issuer: "Gert Bangels",
  };
}

function generatePermits(count) {
  for (let i = 0; i < count; i += 1) permits.push(randomPermit());
}

generatePermits(30);

const app = document.querySelector("#app");
const products = [
  { id: "5612", name: "Employees Aarhus", supportsSms: true },
  { id: "5121", name: "Visitors Copenhagen", supportsSms: true },
  { id: "9121", name: "Residents Odense", supportsSms: false },
  { id: "4837", name: "Contractors Aalborg", supportsSms: false },
  { id: "2746", name: "Hotel guests Skagen", supportsSms: false },
  { id: "8063", name: "Fleet Esbjerg", supportsSms: true },
];
const contractDetailDefaults = {
  description:
    "Der kan laves mindre antal af gæstekort, som lejerne kan rekvirere. Ser at vi at den samme lejer bliver ved med at bestille, skal der lige tages stilling til om dette må fortsætte. Pt. har følgende lejer fået gæstekort Gladsaxe kommune - 24 timer Jobcentret - 1 time Madværk - 50G - 24T - LP teksten er: felt 1 - firma + SAMT IKKE RESERVEREDE PLADSER felt 2 - GLADSAXEVEJ 372 – 382 felt 3 - SØBORG",
  agreedSpots: "240",
  createdOn: "21/10/2026 21:17:40 GMT+2",
  lastChanged: "21/10/2026 21:17:40 GMT+2",
  version: 1,
  issuer: "Gert Bangels",
  subdistrict: "25 - Sydlige Nordsjælland",
  enforcementManager: "John Doe",
  accessTypes: "Non-barrier (1), Barrier (1), Combined (0)",
  landlordAccount: "Cegeka Groep NV – #5612",
  companyName: "Cegeka Groep NV",
  companyAddress: "Kempische Steenweg 293/16 B",
  companyPostcode: "3500 Hasselt",
  companyVat: "BTW BE0123456789",
  mainContact: "Benny Schaeken",
  paymentResponsibility: "landlord",
  paymentEntity: "Cegeka Groep NV – #5612",
  locationResponsible: "ParkBee – #9999",
  facilityAdministrator: "Johan Klewais",
  recipient: "Cegeka Groep NV – #5612",
  recipientDiffers: false,
  cancellationPermitted: true,
  eligibleToCancel: "*.cegeka.com",
  feeType: "threshold",
  cancellationFeeAmount: "20",
  thresholdLevelNumber: "20",
  thresholdLevelPercent: "20",
  increasedFee: "30",
  resetThresholdPeriod: "Quarterly",
  cancellationNoticePeriod: "30",
  sharingType: "combination",
  fixedAmount: "40",
  receivedPeriod: "Quarterly",
  stpShare: "10",
  ltpShare: "20",
  controlFeeShare: "30",
  businessPortalLicense: false,
  administrationFee: false,
  physicalPermitsEnabled: true,
  physicalFreeCount: "15",
  physicalCost: "20",
  guestPermitsEnabled: true,
  guestFreeCount: "15",
  guestCost: "20",
  offsetOutstandingBalance: false,
  sharingAfterReminder: false,
  history: [
    { type: "General section modified", date: "09/07/2026, 14:20", user: "Gert Bangels" },
    { type: "Contract created", date: "09/07/2026, 14:20", user: "Gert Bangels" },
  ],
};
const contracts = [
  {
    recordId: "2942",
    name: "Søborg Hus",
    number: "2942",
    address: "Gladsaxevej 372 - 386, 2860 Søborg",
    startDate: "21/10/2026",
    endDate: "",
    status: "Active",
    facilityIds: ["2942"],
    permitAdministrators: [],
    details: { ...contractDetailDefaults, history: [...contractDetailDefaults.history] },
  },
  {
    recordId: "7652",
    name: "Lorem ipsum",
    number: "7652",
    address: "Dronningensgade 53, 1420 København K",
    startDate: "29/06/2026",
    endDate: "01/01/2027",
    status: "Active",
    facilityIds: ["1234", "5678"],
    permitAdministrators: [],
    details: { ...contractDetailDefaults, history: [...contractDetailDefaults.history] },
  },
  {
    recordId: "998",
    name: "Amet consectetur",
    number: "998",
    address: "Nyborgvej 47, 1823 Frederiksberg C",
    startDate: "29/06/2025",
    endDate: "01/01/2026",
    status: "Expired",
    facilityIds: ["9101"],
    permitAdministrators: [],
    details: { ...contractDetailDefaults, history: [...contractDetailDefaults.history] },
  },
];

const facilityFixtures = [
  {
    id: "2942",
    number: "2942",
    name: "Søborg Hus",
    address: "Gladsaxevej 372 - 386, 2860 Søborg",
    details: {
      number: "2942",
      name: "Søborg Hus",
      address: "Gladsaxevej 372 - 386",
      zip: "2860",
      city: "Søborg",
      subdistrict: "",
      privateSharedRoad: false,
    },
    zones: [{
      id: "2942_1",
      number: "2942_1",
      name: "Q-park Danmark samt ikke reserverede pladser",
      accessType: "Non-barrier access",
    }, {
      id: "2942_2",
      number: "2942_2",
      name: "Q-Park Danmark beboerparkering",
      accessType: "Non-barrier access",
    }, {
      id: "2942_3",
      number: "2942_3",
      name: "Q-Park Danmark besøgsparkering",
      accessType: "Non-barrier access",
    }, {
      id: "2942_4",
      number: "2942_4",
      name: "Q-Park Danmark reserverede pladser",
      accessType: "Barrier access",
    }],
    contacts: [],
  },
  {
    id: "1234",
    number: "1234",
    name: "Søballe",
    address: "Søballvej 24, 8660 Skanderborg",
    details: {
      number: "1234",
      name: "Søballe",
      address: "Søballvej 24",
      zip: "8660",
      city: "Skanderborg",
      subdistrict: "",
      privateSharedRoad: false,
    },
    zones: [
      {
        id: "1234_1",
        number: "1234_1",
        name: "Medarbejderparkeringspladser",
        accessType: "Non-barrier access",
        mappedTo: { name: "Contract X", id: "1234" },
      },
      {
        id: "1234_2",
        number: "1234_2",
        name: "Reserverede parkeringspladser",
        accessType: "Non-barrier access",
      },
    ],
    contacts: [],
  },
  {
    id: "5678",
    number: "5678",
    name: "Søbjerg",
    address: "Søbrovej 75, 5683 Haarby",
    details: {
      number: "5678",
      name: "Søbjerg",
      address: "Søbrovej 75",
      zip: "5683",
      city: "Haarby",
      subdistrict: "",
      privateSharedRoad: false,
    },
    zones: [{
      id: "5678_1",
      number: "5678_1",
      name: "Søbjerg parkeringspladser",
      accessType: "Non-barrier access",
    }],
    contacts: [],
  },
  {
    id: "9101",
    number: "9101",
    name: "Søbjerggård",
    address: "Søbjergvej 145 - 222, 9550 Mariager",
    details: {
      number: "9101",
      name: "Søbjerggård",
      address: "Søbjergvej 145 - 222",
      zip: "9550",
      city: "Mariager",
      subdistrict: "",
      privateSharedRoad: false,
    },
    zones: [{
      id: "9101_1",
      number: "9101_1",
      name: "Søbjerggård parkeringspladser",
      accessType: "Non-barrier access",
    }],
    contacts: [],
  },
];

function escapeHtml(value) {
  const entities = {
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  };
  return String(value).replace(/[&<>"']/g, (character) => entities[character]);
}

function headerMarkup() {
  const contractsActive = window.location.hash.startsWith("#/contracts");
  const usersActive = window.location.hash.startsWith("#/users");
  const permitsActive = !contractsActive && !usersActive;

  return `
    <header class="site-header">
      <div class="header-left">
        <a class="brand" href="#/permits" aria-label="Q-Park home">
          <img src="assets/logo-overview.svg" alt="Q-Park" />
        </a>
        <nav class="primary-nav" aria-label="Main navigation">
          <a class="nav-link" href="#/permits">Prebooking <img src="assets/caret-overview-nav.svg" alt="" /></a>
          <a class="nav-link${contractsActive ? " nav-link-active" : ""}" href="#/contracts"${contractsActive ? ' aria-current="page"' : ""}>Contracts <img src="assets/caret-overview-nav.svg" alt="" /></a>
          <a class="nav-link${permitsActive ? " nav-link-active" : ""}" href="#/permits"${permitsActive ? ' aria-current="page"' : ""}>Permits</a>
          <a class="nav-link${usersActive ? " nav-link-active" : ""}" href="#/users"${usersActive ? ' aria-current="page"' : ""}>Users</a>
        </nav>
      </div>
      <button class="language-button" type="button" aria-label="Language: Danish">
        <span class="dk-flag" style="--flag-mask: url('assets/flag-overview.svg'); --flag-cross-mask: url('assets/flag-cross-overview.svg')">
          <span class="flag-cross-horizontal"></span>
          <span class="flag-cross-vertical"></span>
        </span>
        <span>DK</span>
        <img class="language-caret" src="assets/caret-overview-language.svg" alt="" />
      </button>
    </header>
  `;
}

function plateMarkup(plate) {
  const safePlate = escapeHtml(plate);
  return `
    <span class="license-plate" aria-label="Danish number plate ${safePlate}">
      <span class="plate-country">DK</span>
      <span class="plate-number">${safePlate}</span>
    </span>
  `;
}

function statusMarkup(status) {
  const safeStatus = escapeHtml(status);
  return `<span class="status-badge status-${safeStatus.toLowerCase()}">${safeStatus}</span>`;
}

function permitRowMarkup(permit) {
  return `
    <tr class="permit-row${permit.id === recentlyIssuedPermitId ? " permit-row-new" : ""}" data-permit-id="${permit.id}" tabindex="0" role="link" aria-label="Open permit #${permit.id}">
      <td>${plateMarkup(permit.plate)}</td>
      <td>#${escapeHtml(permit.id)}</td>
      <td title="${escapeHtml(permit.product)}">${escapeHtml(permit.product)}</td>
      <td title="${escapeHtml(confirmationLabel(permit))}">${escapeHtml(confirmationLabel(permit))}</td>
      <td>${escapeHtml(permit.validityStart)}</td>
      <td>${escapeHtml(permit.validityEnd)}</td>
      <td class="status-cell">${statusMarkup(permit.status)}</td>
    </tr>
  `;
}

function toastMarkup(title, content) {
  return `
    <aside class="success-toast" role="status" aria-live="polite" aria-atomic="true">
      <span class="toast-check" aria-hidden="true">✓</span>
      <div class="toast-copy">
        <strong>${escapeHtml(title)}</strong>
        <span>${escapeHtml(content)}</span>
      </div>
      <button class="toast-dismiss" type="button" aria-label="Dismiss notification">×</button>
    </aside>
  `;
}

function showToast(title, content, placement = "left") {
  document.querySelectorAll(".success-toast").forEach((toast) => toast.remove());
  const template = document.createElement("template");
  template.innerHTML = toastMarkup(title, content);
  const toast = template.content.firstElementChild;
  if (placement === "right") toast.classList.add("success-toast--right");
  document.body.append(toast);
  bindToast(toast);
}

function listMarkup() {
  const recentlyIssuedPermit = permits.find((permit) => permit.id === recentlyIssuedPermitId);

  return `
    ${headerMarkup()}
    <main class="overview-page">
      <section class="permits-card" aria-labelledby="issued-permits-title">
        <div class="card-heading">
          <span class="icon-box icon-box-large"><img src="assets/icon-card.svg" alt="" /></span>
          <h1 id="issued-permits-title">Issued permits</h1>
          <div class="table-actions">
            <label class="search-shell">
              <span class="search-field">
                <img src="assets/icon-search.svg" alt="" />
                <input id="permit-search" type="search" placeholder="Number plate, Permit ID" autocomplete="off" />
              </span>
            </label>
            <button class="outline-button table-settings-button" type="button" aria-label="Table settings" disabled>
              <img src="assets/sliders(regular-fa).svg" alt="" />
            </button>
            <button class="add-button" type="button" aria-label="Add permit">
              <img src="assets/icon-add.svg" alt="" />
            </button>
          </div>
        </div>
        <div class="table-scroll">
          <table class="permit-table">
            <colgroup>
              <col class="plate-column" />
              <col /><col /><col /><col /><col />
              <col class="status-column" />
            </colgroup>
            <thead>
              <tr>
                <th scope="col">Number plate</th>
                <th scope="col">Permit ID</th>
                <th scope="col">Product</th>
                <th scope="col">Confirmation</th>
                <th scope="col">Validity start</th>
                <th scope="col">Validity end</th>
                <th scope="col">Status</th>
              </tr>
            </thead>
            <tbody>
            </tbody>
          </table>
          <p class="no-results" hidden>No permits match your search.</p>
          <div class="load-sentinel" aria-hidden="true"></div>
        </div>
      </section>
    </main>
    ${recentlyIssuedPermit ? toastMarkup("Permit issued", `Successfully issued Permit #${recentlyIssuedPermit.id} for ${recentlyIssuedPermit.plate}.`) : ""}
  `;
}

function contractRowMarkup(contract) {
  return `
    <tr class="contract-row${contract.recordId === recentlyCreatedContractId ? " permit-row-new" : ""}" data-contract-id="${escapeHtml(contract.recordId)}" tabindex="0" role="link" aria-label="Open contract ${escapeHtml(contract.name)}">
      <td title="${escapeHtml(contract.name)}">${escapeHtml(contract.name)}</td>
      <td>#${escapeHtml(contract.number)}</td>
      <td title="${escapeHtml(contract.address)}">${escapeHtml(contract.address)}</td>
      <td>${escapeHtml(contract.startDate)}</td>
      <td>${escapeHtml(contract.endDate)}</td>
      <td class="status-cell">${statusMarkup(contract.status)}</td>
    </tr>
  `;
}

function contractsMarkup() {
  const createdContract = contracts.find((contract) => contract.recordId === recentlyCreatedContractId);

  return `
    ${headerMarkup()}
    <div class="contracts-workspace">
      ${contractsSidebarMarkup("contracts")}
      <main class="contracts-main">
        <section class="permits-card" aria-labelledby="contracts-title">
          <div class="card-heading">
            <span class="icon-box icon-box-large"><img src="assets/icon-card.svg" alt="" /></span>
            <h1 id="contracts-title">Contracts</h1>
            <div class="table-actions">
              <label class="search-shell">
                <span class="search-field">
                  <img src="assets/icon-search.svg" alt="" />
                  <input id="contract-search" type="search" placeholder="Contract name or number" autocomplete="off" />
                </span>
              </label>
              <button class="outline-button table-settings-button" type="button" aria-label="Table settings" disabled>
                <img src="assets/sliders(regular-fa).svg" alt="" />
              </button>
              <button class="add-button" type="button" aria-label="Add contract">
                <img src="assets/icon-add.svg" alt="" />
              </button>
            </div>
          </div>
          <div class="table-scroll">
            <table class="permit-table contracts-table">
              <colgroup>
                <col class="contract-name-column" />
                <col class="contract-number-column" />
                <col class="contract-address-column" />
                <col class="contract-date-column" />
                <col class="contract-date-column" />
                <col class="contract-status-column" />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col">Contract name</th>
                  <th scope="col">Number</th>
                  <th scope="col">Address</th>
                  <th scope="col">Start Date</th>
                  <th scope="col">End Date</th>
                  <th scope="col" class="contract-status-heading">Status</th>
                </tr>
              </thead>
              <tbody id="contracts-table-body"></tbody>
            </table>
            <p class="contracts-no-results" hidden>No contracts match your search.</p>
          </div>
        </section>
      </main>
    </div>
    ${createdContract ? toastMarkup("Contract created", `Successfully created Contract ${createdContract.name} – #${createdContract.number}`) : ""}
  `;
}

function contractCreationMarkup(step) {
  const draft = contractCreationDraft;
  const mappedFacilities = draft.mappedFacilities;
  const title =
    step === 1
      ? "New contract"
      : `New contract (${escapeHtml(draft.name)} – #${escapeHtml(draft.number)})`;

  return `
    ${headerMarkup()}
    <div class="contract-create-screen">
      <div class="contract-create-toolbar">
        <button class="back-button contract-create-back" type="button" aria-label="${["Back to contracts", "Back to general", "Back to facility mapping", "Back to policy mapping"][step - 1]}">
          <img src="assets/icon-back.svg" alt="" />
        </button>
        <h1>${title}</h1>
        <span class="contract-create-step">STEP ${step}/4</span>
      </div>
      ${
        step === 1
          ? `
            <main class="contract-create-main">
              <div class="contract-create-content">
                <span class="contract-create-tab">General</span>
                <form id="contract-create-form" class="contract-create-form" novalidate>
                  ${sectionDividerMarkup("CONTRACT IDENTIFIER", { className: "section-divider--create" })}
                  <div class="contract-create-identifier">
                    <div class="contract-create-field" data-create-field="number">
                      <label for="contract-create-number">Contract number</label>
                      <div class="contract-number-input contract-create-number">
                        <span>#</span>
                        <input id="contract-create-number" name="number" type="text" inputmode="numeric" placeholder="E.g. '1234'" value="${escapeHtml(draft.number)}" required aria-invalid="false" aria-describedby="contract-create-number-error" />
                      </div>
                      <span class="contract-create-error" id="contract-create-number-error" hidden>Mandatory field</span>
                    </div>
                    <div class="contract-create-field" data-create-field="name">
                      <label for="contract-create-name">Contract name</label>
                      <input id="contract-create-name" class="form-control" name="name" type="text" placeholder="E.g. 'Magasin du Nord'" value="${escapeHtml(draft.name)}" required aria-invalid="false" aria-describedby="contract-create-name-error" />
                      <span class="contract-create-error" id="contract-create-name-error" hidden>Mandatory field</span>
                    </div>
                  </div>
                  <div class="contract-create-field">
                    <label for="contract-create-description">Description (optional)</label>
                    <textarea id="contract-create-description" class="form-control contract-create-description" name="description" placeholder="Description of the contract">${escapeHtml(draft.description)}</textarea>
                  </div>
                  ${sectionDividerMarkup("CONTRACT AGREEMENTS", { className: "section-divider--create" })}
                  <div class="contract-create-agreements">
                    <div class="contract-create-field">
                      <label for="contract-create-start-date">Start date</label>
                      <input id="contract-create-start-date" class="form-control" name="startDate" type="date" value="${escapeHtml(draft.startDate)}" />
                    </div>
                    <div class="contract-create-field">
                      <label for="contract-create-end-date">End date (optional)</label>
                      <input id="contract-create-end-date" class="form-control" name="endDate" type="date" value="${escapeHtml(draft.endDate)}" />
                    </div>
                    <div class="contract-create-field" data-create-field="agreedSpots">
                      <label for="contract-create-spots">Agreed amount of parking spots</label>
                      <div class="contract-number-input contract-create-spots">
                        <input id="contract-create-spots" name="agreedSpots" type="number" min="0" placeholder="E.g. '20'" value="${escapeHtml(draft.agreedSpots)}" required aria-invalid="false" aria-describedby="contract-create-spots-error" />
                        <span>spots</span>
                      </div>
                      <span class="contract-create-error" id="contract-create-spots-error" hidden>Mandatory field</span>
                    </div>
                  </div>
                </form>
              </div>
            </main>
            <footer class="contract-create-footer">
              <button class="contract-create-next" type="submit" form="contract-create-form">
                <span>Next step – Facility mapping</span><span class="contract-create-chevron" aria-hidden="true">›</span>
              </button>
            </footer>
          `
          : step === 3
          ? policyMappingScreenMarkup()
          : step === 4
          ? cancellationRulesScreenMarkup()
          : `
            <main class="contract-facility-workspace">
              <section class="contract-facility-search-pane" aria-label="Facility mapping">
                <div class="contract-facility-pane-heading">
                  <span class="contract-create-tab">Facility mapping</span>
                  <button class="contract-create-facility" type="button"><img class="circle-plus-icon" src="assets/circle-plus(fa-regular).svg" alt="" />Create Facility</button>
                </div>
                <div class="contract-facility-search-card">
                  <label for="contract-facility-search">Search facility</label>
                  <div class="contract-facility-search">
                    <img src="assets/icon-search.svg" alt="" />
                    <input id="contract-facility-search" type="search" value="${escapeHtml(draft.facilitySearchQuery)}" placeholder="Facility name, number, address" autocomplete="off" />
                  </div>
                  ${sectionDividerMarkup("SEARCH RESULTS", {
                    className: "section-divider--search-results",
                    afterTitleMarkup: ' (<span id="contract-facility-result-count">0</span>)',
                  })}
                  <div id="contract-facility-results">
                    <div class="contract-facility-empty">
                      <img class="contract-facility-empty-illustration" src="assets/no-results.svg" alt="" />
                      <span><strong>No results</strong><small>Enter a search query to get results.</small></span>
                    </div>
                  </div>
                </div>
              </section>
              <section class="contract-facility-map-pane" id="contract-facility-map-pane" aria-label="Mapped facilities">
                <div class="contract-facility-mapped-heading"><span>MAPPED FACILITIES AND ZONES</span><i></i></div>
                <div class="contract-facility-mapped-list${mappedFacilities.length ? "" : " is-empty"}">
                ${
                  mappedFacilities.length
                    ? mappedFacilities.map(mappedFacilityCardMarkup).join("")
                    : `
                      <div class="contract-facility-map-empty">
                        <span class="contract-facility-map-icon" aria-hidden="true">
                          <svg viewBox="0 0 48 48"><path d="M12 12h10M26 12h10M12 16v8M36 16v8M12 28v8M36 28v8M16 36h5M27 36h9M22 10v12M26 18l-4 4-4-4M22 22h12M30 18l4 4-4 4" /></svg>
                        </span>
                        <strong>MAP EXISTING OR CREATE A NEW FACILITY</strong>
                      </div>
                    `
                }
                </div>
              </section>
            </main>
            <footer class="contract-create-footer">
              <button class="contract-create-next" type="button" data-next-policy${mappedFacilities.length ? "" : ' disabled title="Map at least one facility to continue"'}>
                <span>Next step – Policy mapping</span><span class="contract-create-chevron" aria-hidden="true">›</span>
              </button>
            </footer>
            ${facilityCreationPanelMarkup()}
            ${facilityZonePanelMarkup()}
            ${facilityZoneDeleteModalMarkup()}
          `
      }
    </div>
  `;
}

function policyContact(name, email = "", phone = "") {
  return { name, email, phone, note: "", noteOpen: false, selected: true };
}

const landlordAccounts = [
  {
    id: "5612",
    name: "Cegeka Groep NV",
    address: "Kempische Steenweg 293/16 B",
    zip: "3500",
    city: "Hasselt",
    vat: "BE0123456789",
    contacts: [
      policyContact("Benny Schaeken", "benny.schaeken@cegeka.com"),
      policyContact("Jacob Cairns Kinch", "jacob.kinch@cegeka.com"),
      policyContact("John Doe", "john.doe@gmail.com", "0032496640377"),
    ],
    paymentEntity: null,
  },
  {
    id: "5121",
    name: "Cegeka Business Solutions België NV",
    address: "Universiteitslaan 6",
    zip: "3500",
    city: "Hasselt",
    vat: "BE0456789123",
    contacts: [policyContact("Lotte Peeters", "lotte.peeters@cegeka.com"), policyContact("Benny Schaeken", "benny.schaeken@cegeka.com")],
    paymentEntity: null,
  },
  {
    id: "9121",
    name: "Cegeka NV (of Cegeka SA)",
    address: "Kempische Steenweg 307",
    zip: "3500",
    city: "Hasselt",
    vat: "BE0987654321",
    contacts: [policyContact("Benny Schaeken", "benny.schaeken@cegeka.com"), policyContact("Johan Klewais", "", "0032497563243")],
    paymentEntity: null,
  },
  {
    id: "4410",
    name: "Novo Nordisk A/S",
    address: "Novo Allé 1",
    zip: "2880",
    city: "Bagsværd",
    vat: "DK24256790",
    contacts: [policyContact("Mette Jensen", "mette.jensen@novonordisk.com"), policyContact("Lars Nielsen", "", "+4520481736")],
    paymentEntity: null,
  },
  {
    id: "3087",
    name: "A.P. Møller - Mærsk A/S",
    address: "Esplanaden 50",
    zip: "1263",
    city: "København K",
    vat: "DK22756214",
    contacts: [policyContact("Sofie Hansen", "sofie.hansen@maersk.com")],
    paymentEntity: null,
  },
];

const externalCompanies = [
  { id: "7654", name: "Corda Campus", address: "Kempische Steenweg 311", zip: "3500", city: "Hasselt", vat: "BE0812345678", inspectors: ["Johan Klewais", "Sarah Vos"] },
  { id: "9999", name: "ParkBee", address: "Danzigerkade 2", zip: "1013 AP", city: "Amsterdam", vat: "NL855117283B01", inspectors: ["Pieter de Vries", "Emma Bakker"] },
  { id: "6120", name: "Apcoa Parking Danmark A/S", address: "Vesterbrogade 6D", zip: "1620", city: "København V", vat: "DK25528670", inspectors: ["Mads Kristensen", "Ida Larsen"] },
  { id: "4381", name: "Securitas A/S", address: "Sydmarken 9", zip: "2860", city: "Søborg", vat: "DK13573829", inspectors: ["Anders Poulsen"] },
];

const policySearchSources = {
  landlord: {
    items: () => landlordAccounts,
    selectedId: (policy) => policy.landlordAccountId,
    emptySuffix: " or create a new landlord account.",
  },
  external: {
    items: () => externalCompanies,
    selectedId: (policy) => policy.externalCompanyId,
    emptySuffix: ".",
  },
  paymentEntity: {
    items: () => externalCompanies,
    selectedId: (policy) => policy.paymentEntityExternalCompanyId,
    emptySuffix: ".",
  },
};

function emptyPolicyDraft() {
  return {
    landlordAccountId: "",
    mainContact: "",
    paymentResponsibility: "landlord",
    paymentEntityExternalCompanyId: "",
    locationResponsibility: "landlord",
    inspector: "",
    externalCompanyId: "",
    externalInspector: "",
    recipientDiffers: false,
    recipientName: "",
    recipientAttention: "",
    recipientAddress1: "",
    recipientAddress2: "",
    recipientZip: "",
    recipientCity: "",
    sharingType: "none",
    fixedAmount: "",
    receivedPeriod: "Quarterly",
    stpShare: "",
    ltpShare: "",
    controlFeeShare: "",
    businessPortalLicense: false,
    administrationFee: false,
    physicalPermitsEnabled: false,
    physicalFreeCount: "",
    physicalCost: "",
    guestPermitsEnabled: false,
    guestFreeCount: "",
    guestCost: "",
    offsetOutstandingBalance: false,
    sharingAfterReminder: false,
  };
}

function findLandlordAccount(id) {
  return landlordAccounts.find((account) => account.id === id);
}

function findExternalCompany(id) {
  return externalCompanies.find((company) => company.id === id);
}

function policyCompanyLabel(company) {
  return `${company.name} – #${company.id}`;
}

function policySearchSelectMarkup(key, { label, placeholder, searchPlaceholder, selected, triggerId }) {
  return `
    <div class="policy-search-select" data-search-select="${key}">
      <div class="policy-search-select-control${selected ? " has-value" : ""}">
        <button${triggerId ? ` id="${triggerId}"` : ""} class="form-control policy-search-select-trigger" type="button" data-search-select-trigger aria-label="${escapeHtml(label)}${selected ? `: ${escapeHtml(policyCompanyLabel(selected))}` : ""}" aria-haspopup="listbox" aria-expanded="false" aria-controls="policy-search-results-${key}">
          <span${selected ? "" : ' class="is-placeholder"'}>${escapeHtml(selected ? policyCompanyLabel(selected) : placeholder)}</span>
        </button>
        ${selected ? `<button class="policy-search-select-clear" type="button" data-search-select-clear aria-label="Clear ${escapeHtml(label.toLowerCase())}">×</button>` : ""}
        <img class="policy-search-select-chevron" src="assets/icon-dropdown.svg" alt="" />
      </div>
      <div class="product-dropdown policy-search-select-dropdown" data-search-select-dropdown hidden>
        <div class="product-search">
          <img src="assets/icon-search.svg" alt="" />
          <input type="text" placeholder="${escapeHtml(searchPlaceholder)}" autocomplete="off" aria-label="Search ${escapeHtml(label.toLowerCase())}" data-search-select-input />
          <button class="policy-search-query-clear" type="button" data-search-select-query-clear aria-label="Clear search" hidden>×</button>
        </div>
        <div id="policy-search-results-${key}" class="policy-search-select-results" role="listbox" aria-label="${escapeHtml(label)}" data-search-select-results></div>
      </div>
    </div>
  `;
}

function policySearchResultsMarkup(key, query, policy) {
  const source = policySearchSources[key];
  const term = query.trim().toLowerCase();
  const matches = term
    ? source.items().filter((item) => `${item.name} ${item.id}`.toLowerCase().includes(term))
    : [];
  if (!matches.length) {
    return `
      <div class="contract-facility-empty policy-search-select-empty">
        <img class="contract-facility-empty-illustration" src="assets/no-results.svg" alt="" />
        <span><strong>No results</strong><small>${escapeHtml(`${term ? "Try a different search query" : "Enter a search query to get results"}${source.emptySuffix}`)}</small></span>
      </div>
    `;
  }
  const selectedId = source.selectedId(policy);
  return `<div class="product-options">${matches
    .map(
      (item) => `
        <button class="product-option" type="button" role="option" aria-selected="${item.id === selectedId}" data-search-select-option="${escapeHtml(item.id)}">
          <span>${highlightFacilityMatch(item.name, query)}</span>
          <span>#${highlightFacilityMatch(item.id, query)}</span>
        </button>
      `,
    )
    .join("")}</div>`;
}

function policyPersonSelect(name, label, options, value) {
  return selectControlMarkup(`
    <select id="contract-field-${name}" class="form-control select-control" name="${name}" aria-label="${escapeHtml(label)}">
      ${options.map((option) => `<option${option === value ? " selected" : ""}>${escapeHtml(option)}</option>`).join("")}
    </select>
  `);
}

function policyCompanyInfoMarkup(company) {
  return `
    <section class="contract-policy-card-column">
      <strong>Company information</strong>
      <p>${escapeHtml(company.name)}<br />${escapeHtml(company.address)}<br />${escapeHtml(`${company.zip} ${company.city}`)}<br />BTW ${escapeHtml(company.vat)}</p>
    </section>
  `;
}

function policyEditButton(attribute, label) {
  return `<button class="contracts-edit-icon contract-policy-edit" type="button" ${attribute} aria-label="${escapeHtml(label)}" title="${escapeHtml(label)}"><img src="assets/pen(solid-fa).svg" alt="" /></button>`;
}

function policyAddonField(label, name, value, addon, options = {}) {
  return `
    <div class="field-group">
      <label for="contract-field-${name}">${escapeHtml(label)}</label>
      <div class="contract-number-input contract-addon-input">
        <input id="contract-field-${name}" name="${name}" type="number" min="0"${options.max ? ` max="${options.max}"` : ""} value="${escapeHtml(value)}"${options.placeholder ? ` placeholder="${escapeHtml(options.placeholder)}"` : ""} />
        <span>${escapeHtml(addon)}</span>
      </div>
    </div>
  `;
}

function policyToggleCard(name, title, checked, options = {}) {
  return `
    <div class="contract-payment-card contract-policy-toggle-card">
      <label class="contract-toggle-row">
        <input type="checkbox" name="${name}"${checked ? " checked" : ""} />
        <span class="contract-policy-toggle-copy"><span>${escapeHtml(title)}</span>${options.description ? `<small>${escapeHtml(options.description)}</small>` : ""}</span>
      </label>
      ${checked && options.content ? `<div class="contract-policy-toggle-fields">${options.content}</div>` : ""}
    </div>
  `;
}

function policyMappingFormMarkup(policy) {
  const account = findLandlordAccount(policy.landlordAccountId);
  const company = findExternalCompany(policy.externalCompanyId);
  const paymentEntity = findExternalCompany(policy.paymentEntityExternalCompanyId);
  const contactNames = account ? account.contacts.map((contact) => contact.name) : [];
  const sharing = policy.sharingType;
  const external = policy.locationResponsibility === "external";

  const landlordCard = account
    ? `
      <div class="contract-policy-card">
        <div class="contract-policy-card-columns">
          ${policyCompanyInfoMarkup(account)}
          <section class="contract-policy-card-column">
            <label for="contract-field-mainContact"><strong>Main contact person</strong></label>
            ${policyPersonSelect("mainContact", "Main contact person", contactNames, policy.mainContact)}
          </section>
        </div>
        ${policyEditButton("data-edit-landlord", `Edit landlord account ${account.name}`)}
      </div>
    `
    : "";

  const landlordInspectorCard = account
    ? `
      <div class="contract-policy-card">
        <div class="contract-policy-card-columns">
          <section class="contract-policy-card-column">
            <label for="contract-field-inspector"><strong>Inspector</strong></label>
            ${policyPersonSelect("inspector", "Inspector", contactNames, policy.inspector)}
          </section>
        </div>
        ${policyEditButton("data-edit-inspector", "Edit landlord account contacts")}
      </div>
    `
    : "";

  const externalMarkup = `
    <div class="field-group contract-policy-external">
      <label for="policy-external-trigger">External company</label>
      ${policySearchSelectMarkup("external", {
        label: "External company",
        placeholder: "Select an external company",
        searchPlaceholder: "Company name, number",
        selected: company,
        triggerId: "policy-external-trigger",
      })}
    </div>
    ${
      company
        ? `
          <div class="contract-policy-card">
            <div class="contract-policy-card-columns">
              ${policyCompanyInfoMarkup(company)}
              <section class="contract-policy-card-column">
                <label for="contract-field-externalInspector"><strong>Inspector</strong></label>
                ${policyPersonSelect("externalInspector", "Inspector", company.inspectors, policy.externalInspector)}
              </section>
            </div>
            ${policyEditButton("data-edit-external", `Change external company ${company.name}`)}
          </div>
        `
        : ""
    }
  `;

  const flatFields = `
    <div class="contract-editor-grid contract-policy-fields">
      ${contractEditorField("Fixed amount", "fixedAmount", policy.fixedAmount, { type: "number", placeholder: "E.g. '40'" })}
      <div class="field-group">
        <label for="contract-field-receivedPeriod">Received</label>
        ${selectControlMarkup(`
          <select id="contract-field-receivedPeriod" class="form-control select-control" name="receivedPeriod">
            ${["Monthly", "Quarterly", "Yearly"].map((period) => `<option${policy.receivedPeriod === period ? " selected" : ""}>${period}</option>`).join("")}
          </select>
        `)}
      </div>
    </div>
  `;
  const percentageFields = `
    <div class="contract-policy-fields contract-policy-percentages">
      ${policyAddonField("STP share", "stpShare", policy.stpShare, "%", { max: 100, placeholder: "E.g. '10'" })}
      ${policyAddonField("LTP share", "ltpShare", policy.ltpShare, "%", { max: 100, placeholder: "E.g. '20'" })}
      ${policyAddonField("Control fee share", "controlFeeShare", policy.controlFeeShare, "%", { max: 100, placeholder: "E.g. '30'" })}
    </div>
  `;

  return `
    <div class="contract-policy-alert" role="note">
      <img src="assets/icon-info.svg" alt="" />
      <p>You are configuring contract-level defaults. All facilities will inherit these settings. Facility-specific overrides can be configured later.</p>
    </div>
    ${sectionDividerMarkup("LANDLORD ACCOUNT", {
      className: "section-divider--create",
      actionMarkup: '<button class="facility-inline-action" type="button" data-create-landlord><img class="circle-plus-icon" src="assets/circle-plus(fa-regular).svg" alt="" />Create Landlord Account</button>',
    })}
    <div class="contract-policy-section">
      ${policySearchSelectMarkup("landlord", {
        label: "Landlord account",
        placeholder: "Select a landlord account",
        searchPlaceholder: "Landlord account name, number",
        selected: account,
      })}
      ${landlordCard}
    </div>
    ${sectionDividerMarkup("PAYMENT ENTITY", { className: "section-divider--create" })}
    <div class="contract-policy-section">
      <div class="contract-responsible-options" role="radiogroup" aria-label="Payment entity">
        <label class="contract-responsible-option">
          <input type="radio" name="paymentResponsibility" value="landlord"${policy.paymentResponsibility === "landlord" ? " checked" : ""} />
          <span>Landlord account handles payment</span>
        </label>
        <label class="contract-responsible-option">
          <input type="radio" name="paymentResponsibility" value="external"${policy.paymentResponsibility === "external" ? " checked" : ""} />
          <span>External party handles payment</span>
        </label>
      </div>
      ${
        policy.paymentResponsibility === "external"
          ? `
            <div class="field-group contract-policy-external">
              <label for="policy-payment-entity-trigger">Payment entity</label>
              ${policySearchSelectMarkup("paymentEntity", {
                label: "Payment entity",
                placeholder: "Select an external company",
                searchPlaceholder: "Company name, number",
                selected: paymentEntity,
                triggerId: "policy-payment-entity-trigger",
              })}
            </div>
          `
          : ""
      }
    </div>
    ${sectionDividerMarkup("LOCATION BOUND RESPONSIBLES", { className: "section-divider--create" })}
    <div class="contract-policy-section">
      <div class="contract-responsible-options" role="radiogroup" aria-label="Location bound responsibles">
        <label class="contract-responsible-option">
          <input type="radio" name="locationResponsibility" value="landlord"${external ? "" : " checked"} />
          <span>Landlord account handles the location</span>
        </label>
        <label class="contract-responsible-option">
          <input type="radio" name="locationResponsibility" value="external"${external ? " checked" : ""} />
          <span>External party is responsible</span>
        </label>
      </div>
      ${external ? externalMarkup : landlordInspectorCard}
    </div>
    ${sectionDividerMarkup("RECIPIENT", { className: "section-divider--create" })}
    <div class="contract-policy-section">
      <label class="contract-editor-checkbox"><input type="checkbox" name="recipientDiffers"${policy.recipientDiffers ? " checked" : ""} />Recipient differs from landlord account</label>
      ${
        policy.recipientDiffers
          ? `
            <div class="contract-policy-recipient">
              ${contractEditorField("Recipient name", "recipientName", policy.recipientName, { placeholder: "E.g. 'Q-Park Denmark'" })}
              ${contractEditorField("Attention", "recipientAttention", policy.recipientAttention, { placeholder: "E.g. 'Jane Doe'" })}
              ${contractEditorField("Address line 1", "recipientAddress1", policy.recipientAddress1, { placeholder: "E.g. 'Dronningestræde 1'" })}
              ${contractEditorField("Address line 2 (optional)", "recipientAddress2", policy.recipientAddress2)}
              <div class="contract-editor-grid">
                ${contractEditorField("ZIP / Postal code", "recipientZip", policy.recipientZip, { placeholder: "E.g. '5960'" })}
                ${contractEditorField("City / Town", "recipientCity", policy.recipientCity, { placeholder: "E.g. 'Marstal'" })}
              </div>
            </div>
          `
          : ""
      }
    </div>
    ${sectionDividerMarkup("REVENUE SHARING OPTIONS", { className: "section-divider--create" })}
    <div class="contract-policy-section">
      ${contractRadioCard("sharingType", "none", "No sharing", "No revenue sharing is done", sharing === "none")}
      <div class="contract-policy-sharing-options">
        ${contractRadioCard("sharingType", "flat", "Flat rate", "Fixed amount regardless of turnover", sharing === "flat")}
        ${contractRadioCard("sharingType", "percentage", "Percentage", "Get a percentage on LTP, STP and control fee shares", sharing === "percentage")}
        ${contractRadioCard("sharingType", "combination", "Combination", "Percentage based pricing in combo with a flat rate", sharing === "combination")}
      </div>
      ${["flat", "combination"].includes(sharing) ? flatFields : ""}
      ${["percentage", "combination"].includes(sharing) ? percentageFields : ""}
    </div>
    ${sectionDividerMarkup("ADDITIONAL PAYMENTS", { className: "section-divider--create" })}
    <div class="contract-policy-section">
      <div class="contract-editor-checkboxes contract-policy-checkboxes">
        <label><input type="checkbox" name="businessPortalLicense"${policy.businessPortalLicense ? " checked" : ""} />Business Portal license</label>
        <label><input type="checkbox" name="administrationFee"${policy.administrationFee ? " checked" : ""} />Administration fee</label>
      </div>
      ${policyToggleCard("physicalPermitsEnabled", "Requires payment for physical permits", policy.physicalPermitsEnabled, {
        content: `<div class="contract-editor-grid">
          ${policyAddonField("Number of free parking permits", "physicalFreeCount", policy.physicalFreeCount, "permits", { placeholder: "E.g. '15'" })}
          ${contractEditorField("Cost per (additional) physical permit", "physicalCost", policy.physicalCost, { type: "number", placeholder: "E.g. '20'" })}
        </div>`,
      })}
      ${policyToggleCard("guestPermitsEnabled", "Requires payment for physical guest permits", policy.guestPermitsEnabled, {
        content: `<div class="contract-editor-grid">
          ${policyAddonField("Number of free guest parking permits", "guestFreeCount", policy.guestFreeCount, "permits", { placeholder: "E.g. '15'" })}
          ${contractEditorField("Cost per (additional) physical guest permit", "guestCost", policy.guestCost, { type: "number", placeholder: "E.g. '20'" })}
        </div>`,
      })}
    </div>
    ${sectionDividerMarkup("OUTSTANDING PAYMENTS", { className: "section-divider--create" })}
    <div class="contract-policy-section">
      ${policyToggleCard("offsetOutstandingBalance", "Offset outstanding balance", policy.offsetOutstandingBalance)}
      ${policyToggleCard("sharingAfterReminder", "Sharing after reminder", policy.sharingAfterReminder)}
    </div>
  `;
}

function policyMappingScreenMarkup() {
  return `
    <main class="contract-create-main">
      <div class="contract-create-content">
        <span class="contract-create-tab">Policy mapping</span>
        <form id="contract-policy-form" class="contract-create-form contract-policy-form" novalidate>
          ${policyMappingFormMarkup(contractCreationDraft.policy)}
        </form>
      </div>
    </main>
    <footer class="contract-create-footer">
      <button class="contract-create-next" type="button" data-next-cancellation>
        <span>Final step – Cancellation rules</span><span class="contract-create-chevron" aria-hidden="true">›</span>
      </button>
    </footer>
    ${slideOutPanelMarkup("Create Landlord Account", "", {
      componentClass: "contract-landlord-component",
      formClass: "contract-landlord-form",
      formId: "contract-landlord-form",
      titleId: "contract-landlord-title",
      noValidate: true,
    })}
  `;
}

const cancellationResetPeriods = ["Monthly", "Quarterly", "Yearly"];

function emptyCancellationDraft() {
  return {
    cancellationPermitted: true,
    eligibleToCancel: "",
    feeType: "none",
    cancellationFeeUnit: "fixed",
    cancellationFeeAmount: "",
    thresholdLevelNumber: "",
    thresholdLevelPercent: "",
    increasedFee: "",
    resetThresholdPeriod: "",
    cancellationNoticePeriod: "",
  };
}

function cancellationRequiredFields(cancellation) {
  if (!cancellation.cancellationPermitted) return [];
  const feeFields = { none: [], linear: ["cancellationFeeAmount"] }[cancellation.feeType] || [
    "cancellationFeeAmount",
    "thresholdLevelNumber",
    "thresholdLevelPercent",
    "increasedFee",
    "resetThresholdPeriod",
  ];
  return [...feeFields, "cancellationNoticePeriod"];
}

function cancellationErrors(cancellation) {
  const percentageFields = new Set(["thresholdLevelPercent"]);
  if (cancellation.cancellationFeeUnit === "percentage") {
    percentageFields.add("cancellationFeeAmount");
    percentageFields.add("increasedFee");
  }
  return cancellationRequiredFields(cancellation).reduce((errors, name) => {
    const value = String(cancellation[name] ?? "").trim();
    if (!value) errors[name] = "Mandatory field";
    else if (name !== "resetThresholdPeriod" && Number(value) < 0) errors[name] = "Enter a positive value";
    else if (percentageFields.has(name) && Number(value) > 100) errors[name] = "Enter a percentage between 0 and 100";
    return errors;
  }, {});
}

function cancellationFieldMarkup(label, name, value, errors, options = {}) {
  const error = errors[name];
  const describedBy = [error ? `contract-field-${name}-error` : "", options.hint ? `contract-field-${name}-hint` : ""]
    .filter(Boolean)
    .join(" ");
  const input = `<input id="contract-field-${name}"${options.addon ? "" : ' class="form-control"'} name="${name}" type="number" min="0"${options.max ? ` max="${options.max}"` : ""} value="${escapeHtml(value)}"${options.placeholder ? ` placeholder="${escapeHtml(options.placeholder)}"` : ""} aria-invalid="${Boolean(error)}"${describedBy ? ` aria-describedby="${describedBy}"` : ""} />`;
  return `
    <div class="field-group contract-cancellation-field${error ? " has-error" : ""}" data-cancellation-field="${name}">
      <label for="contract-field-${name}">${escapeHtml(label)}</label>
      ${options.addon ? `<div class="contract-number-input contract-addon-input">${input}<span>${escapeHtml(options.addon)}</span></div>` : input}
      ${error ? `<span class="contract-create-error" id="contract-field-${name}-error">${escapeHtml(error)}</span>` : ""}
      ${options.hint ? `<p class="contract-cancellation-hint" id="contract-field-${name}-hint">${escapeHtml(options.hint)}</p>` : ""}
    </div>
  `;
}

function cancellationRulesFormMarkup(cancellation, errors = {}) {
  const permitted = cancellation.cancellationPermitted;
  const feeType = cancellation.feeType;
  const percentage = cancellation.cancellationFeeUnit === "percentage";
  const feeAddon = percentage ? "%" : "";
  const resetError = errors.resetThresholdPeriod;
  const feeFields =
    feeType === "none"
      ? ""
      : `
        <div class="contract-cancellation-fields">
          <div class="contract-cancellation-row">
            <div class="field-group">
              <label for="contract-field-cancellationFeeUnit">Fee type</label>
              ${selectControlMarkup(`
                <select id="contract-field-cancellationFeeUnit" class="form-control select-control" name="cancellationFeeUnit">
                  <option value="fixed"${percentage ? "" : " selected"}>Fixed fee</option>
                  <option value="percentage"${percentage ? " selected" : ""}>Percentage fee</option>
                </select>
              `)}
            </div>
            ${cancellationFieldMarkup("Cancellation fee amount", "cancellationFeeAmount", cancellation.cancellationFeeAmount, errors, {
              addon: feeAddon,
              max: percentage ? 100 : undefined,
              placeholder: percentage ? "E.g. '10'" : "E.g. '20'",
            })}
          </div>
          ${
            feeType === "threshold"
              ? `
                <div class="contract-cancellation-row">
                  ${cancellationFieldMarkup("Threshold level (# of cancellations)", "thresholdLevelNumber", cancellation.thresholdLevelNumber, errors, {
                    placeholder: "E.g. '25'",
                    hint: "From which amount of cancellations do we increase our cancellation fee?",
                  })}
                  ${cancellationFieldMarkup("Threshold level (% of cancellations)", "thresholdLevelPercent", cancellation.thresholdLevelPercent, errors, {
                    addon: "%",
                    max: 100,
                    placeholder: "E.g. '20'",
                    hint: "From which cancellation percentage do we increase our cancellation fee?",
                  })}
                </div>
                <div class="contract-cancellation-row">
                  ${cancellationFieldMarkup("Increased cancellation fee", "increasedFee", cancellation.increasedFee, errors, {
                    addon: feeAddon,
                    max: percentage ? 100 : undefined,
                    placeholder: "E.g. '30'",
                    hint: "Fee charged for each cancellation after the threshold level within reset threshold period.",
                  })}
                  <div class="field-group contract-cancellation-field${resetError ? " has-error" : ""}" data-cancellation-field="resetThresholdPeriod">
                    <label for="contract-field-resetThresholdPeriod">Reset threshold period</label>
                    ${selectControlMarkup(`
                      <select id="contract-field-resetThresholdPeriod" class="form-control select-control" name="resetThresholdPeriod" aria-invalid="${Boolean(resetError)}" aria-describedby="${resetError ? "contract-field-resetThresholdPeriod-error " : ""}contract-field-resetThresholdPeriod-hint">
                        <option value="" disabled${cancellation.resetThresholdPeriod ? "" : " selected"}>Select a reset period</option>
                        ${cancellationResetPeriods.map((period) => `<option${cancellation.resetThresholdPeriod === period ? " selected" : ""}>${period}</option>`).join("")}
                      </select>
                    `)}
                    ${resetError ? `<span class="contract-create-error" id="contract-field-resetThresholdPeriod-error">${escapeHtml(resetError)}</span>` : ""}
                    <p class="contract-cancellation-hint" id="contract-field-resetThresholdPeriod-hint">After what period do we reset the threshold counters?</p>
                  </div>
                </div>
              `
              : ""
          }
        </div>
      `;

  return `
    <div class="contract-policy-alert" role="note">
      <img src="assets/icon-info.svg" alt="" />
      <p>You are configuring contract-level defaults. All facilities will inherit these settings. Facility-specific overrides can be configured later.</p>
    </div>
    <div class="contract-policy-section contract-cancellation-section">
      <div class="contract-cancellation-permission" role="radiogroup" aria-label="Cancellation permission">
        ${contractRadioCard("cancellationPermitted", "yes", "Cancellation permitted", "Control fees within this contract can be cancelled", permitted)}
        ${contractRadioCard("cancellationPermitted", "no", "No cancellation permitted", "Control fees within this contract cannot be cancelled", !permitted)}
      </div>
      ${
        permitted
          ? `
            <div class="field-group">
              <label for="contract-field-eligibleToCancel">Who is eligible to cancel?</label>
              <textarea id="contract-field-eligibleToCancel" class="form-control contract-editor-textarea contract-editor-textarea-short" name="eligibleToCancel" placeholder="E.g. *@cegeka.com, Jane Doe, ...">${escapeHtml(cancellation.eligibleToCancel)}</textarea>
            </div>
          `
          : ""
      }
    </div>
    ${
      permitted
        ? `
          ${sectionDividerMarkup("CANCELLATION FEES", { className: "section-divider--create" })}
          <div class="contract-policy-section contract-cancellation-section">
            <div class="contract-cancellation-options" role="radiogroup" aria-label="Cancellation fees">
              ${contractRadioCard("feeType", "none", "No fees", "Cancellation can be done without administering fees", feeType === "none")}
              ${contractRadioCard("feeType", "linear", "Linear fees", "Fees stay the same, regardless of the cancellation amount", feeType === "linear")}
              ${contractRadioCard("feeType", "threshold", "Threshold fees", "Increased fees after a certain amount of cancellations", feeType === "threshold")}
            </div>
            ${feeFields}
          </div>
          ${sectionDividerMarkup("NOTICE PERIOD", { className: "section-divider--create" })}
          <div class="contract-policy-section contract-cancellation-section">
            <div class="contract-cancellation-row">
              ${cancellationFieldMarkup("Cancellation notice", "cancellationNoticePeriod", cancellation.cancellationNoticePeriod, errors, {
                addon: "days",
                placeholder: "E.g. '30'",
              })}
            </div>
            <p class="contract-cancellation-hint contract-cancellation-notice-hint">The number of days’ notice required before the cancellation becomes effective.</p>
          </div>
        `
        : ""
    }
  `;
}

function cancellationRulesScreenMarkup() {
  return `
    <main class="contract-create-main">
      <div class="contract-create-content">
        <span class="contract-create-tab">Control fee cancellation rules</span>
        <form id="contract-cancellation-form" class="contract-create-form contract-policy-form contract-cancellation-form" novalidate>
          ${cancellationRulesFormMarkup(contractCreationDraft.cancellation)}
        </form>
      </div>
    </main>
    <footer class="contract-create-footer">
      <button class="contract-create-next" type="submit" form="contract-cancellation-form">
        <span>Create Contract</span><span class="contract-create-chevron" aria-hidden="true">›</span>
      </button>
    </footer>
  `;
}

function contractFromDraft(draft) {
  const policy = draft.policy || emptyPolicyDraft();
  const cancellation = draft.cancellation;
  const landlord = findLandlordAccount(policy.landlordAccountId);
  const external = policy.locationResponsibility === "external" ? findExternalCompany(policy.externalCompanyId) : null;
  const paymentEntity = policy.paymentResponsibility === "external" ? findExternalCompany(policy.paymentEntityExternalCompanyId) : null;
  const landlordLabel = landlord ? policyCompanyLabel(landlord) : "";
  const facility = draft.mappedFacilities[0];
  const now = new Date();
  const createdOn = formatMetadataDate(now);
  const start = draft.startDate;
  const end = draft.endDate;
  const today = todayInputValue();
  const recordId = contracts.some((contract) => contract.recordId === draft.number) ? `${draft.number}-${now.getTime()}` : draft.number;
  const percentageFee = cancellation.cancellationFeeUnit === "percentage";

  return {
    recordId,
    name: draft.name,
    number: draft.number,
    address: facility?.address || "",
    startDate: formatDate(start),
    endDate: formatDate(end),
    status: end && end < today ? "Expired" : start > today ? "Scheduled" : "Active",
    facilities: draft.mappedFacilities.map((item) => ({
      ...item,
      zones: item.zones.map((zone) => ({ ...zone })),
    })),
    permitAdministrators: [],
    details: {
      ...contractDetailDefaults,
      description: draft.description,
      agreedSpots: draft.agreedSpots,
      createdOn,
      lastChanged: createdOn,
      version: 1,
      subdistrict: facility?.details?.subdistrict || contractDetailDefaults.subdistrict,
      facilityCount: draft.mappedFacilities.length,
      zoneCount: draft.mappedFacilities.reduce((total, item) => total + item.zones.filter((zone) => zone.selected !== false && !zone.mappedTo).length, 0),
      landlordAccount: landlordLabel,
      companyName: landlord?.name || "",
      companyAddress: landlord?.address || "",
      companyPostcode: landlord ? `${landlord.zip} ${landlord.city}` : "",
      companyVat: landlord?.vat || "",
      mainContact: policy.mainContact,
      paymentResponsibility: policy.paymentResponsibility,
      paymentEntity: paymentEntity ? policyCompanyLabel(paymentEntity) : policy.paymentResponsibility === "external" ? "" : landlordLabel,
      locationResponsible: external ? policyCompanyLabel(external) : landlordLabel,
      facilityAdministrator: external ? policy.externalInspector : policy.inspector,
      recipient: policy.recipientDiffers ? policy.recipientName : landlordLabel,
      recipientDiffers: policy.recipientDiffers,
      sharingType: policy.sharingType,
      fixedAmount: policy.fixedAmount,
      receivedPeriod: policy.receivedPeriod,
      stpShare: policy.stpShare,
      ltpShare: policy.ltpShare,
      controlFeeShare: policy.controlFeeShare,
      businessPortalLicense: policy.businessPortalLicense,
      administrationFee: policy.administrationFee,
      physicalPermitsEnabled: policy.physicalPermitsEnabled,
      physicalFreeCount: policy.physicalFreeCount,
      physicalCost: policy.physicalCost,
      guestPermitsEnabled: policy.guestPermitsEnabled,
      guestFreeCount: policy.guestFreeCount,
      guestCost: policy.guestCost,
      offsetOutstandingBalance: policy.offsetOutstandingBalance,
      sharingAfterReminder: policy.sharingAfterReminder,
      cancellationPermitted: cancellation.cancellationPermitted,
      eligibleToCancel: cancellation.eligibleToCancel.trim(),
      feeType: cancellation.feeType,
      cancellationFeeUnit: percentageFee ? "percentage" : "fixed",
      cancellationFeeAmount: cancellation.cancellationFeeAmount,
      thresholdLevelNumber: cancellation.thresholdLevelNumber,
      thresholdLevelPercent: cancellation.thresholdLevelPercent,
      increasedFee: cancellation.increasedFee,
      resetThresholdPeriod: cancellation.resetThresholdPeriod,
      cancellationNoticePeriod: cancellation.cancellationNoticePeriod,
      history: [{ type: "Contract created", date: createdOn.replace(" ", ", "), user: "Gert Bangels" }],
    },
  };
}

function bindCancellationRules() {
  const cancellation = contractCreationDraft.cancellation;
  const main = document.querySelector(".contract-create-main");
  const form = document.querySelector("#contract-cancellation-form");
  let errors = {};

  const renderForm = (focusSelector) => {
    const scrollTop = main.scrollTop;
    form.innerHTML = cancellationRulesFormMarkup(cancellation, errors);
    main.scrollTop = scrollTop;
    if (focusSelector) form.querySelector(focusSelector)?.focus({ preventScroll: true });
  };

  const clearError = (name) => {
    if (!errors[name]) return;
    delete errors[name];
    const field = form.querySelector(`[data-cancellation-field="${name}"]`);
    field?.classList.remove("has-error");
    field?.querySelector(".contract-create-error")?.remove();
    const control = form.elements.namedItem(name);
    control?.setAttribute("aria-invalid", "false");
    const describedBy = (control?.getAttribute("aria-describedby") || "").split(" ").filter((id) => id && id !== `contract-field-${name}-error`);
    if (describedBy.length) control.setAttribute("aria-describedby", describedBy.join(" "));
    else control?.removeAttribute("aria-describedby");
  };

  form.addEventListener("input", (event) => {
    const target = event.target;
    if (!(target.name in cancellation) || target.type === "radio") return;
    cancellation[target.name] = target.value;
    if (target.value.trim()) clearError(target.name);
  });

  form.addEventListener("change", (event) => {
    const target = event.target;
    if (target.name === "cancellationPermitted") {
      cancellation.cancellationPermitted = target.value === "yes";
    } else if (target.name === "feeType" || target.name === "cancellationFeeUnit") {
      cancellation[target.name] = target.value;
    } else {
      return;
    }
    errors = {};
    const selector = target.type === "radio" ? `[name="${target.name}"][value="${target.value}"]` : `[name="${target.name}"]`;
    renderForm(selector);
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    errors = cancellationErrors(cancellation);
    const firstInvalid = cancellationRequiredFields(cancellation).find((name) => errors[name]);
    if (firstInvalid) {
      renderForm();
      const control = form.elements.namedItem(firstInvalid);
      control.focus({ preventScroll: true });
      control.closest(".field-group").scrollIntoView({ block: "center" });
      return;
    }
    const contract = contractFromDraft(contractCreationDraft);
    contracts.unshift(contract);
    recentlyCreatedContractId = contract.recordId;
    contractCreationDraft = null;
    window.location.hash = "/contracts";
  });
}

function emptyLandlordCompany() {
  return { clientNumber: "", name: "", vat: "", address: "", zip: "", city: "" };
}

function landlordEditorFor(account, tab = "general") {
  if (!account) {
    return {
      accountId: null,
      tab,
      attempted: false,
      details: emptyLandlordCompany(),
      thirdParty: false,
      payment: emptyLandlordCompany(),
      contacts: [],
    };
  }
  return {
    accountId: account.id,
    tab,
    attempted: false,
    details: { clientNumber: account.id, name: account.name, vat: account.vat, address: account.address, zip: account.zip, city: account.city },
    thirdParty: Boolean(account.paymentEntity),
    payment: account.paymentEntity
      ? { ...emptyLandlordCompany(), ...account.paymentEntity, clientNumber: account.paymentEntity.id }
      : emptyLandlordCompany(),
    contacts: account.contacts.map((contact) => ({ ...contact, noteOpen: Boolean(contact.note), selected: true })),
  };
}

function hasValidLandlordContact(editor) {
  return editor.contacts.some((contact) => contact.name.trim() && (contact.email.trim() || contact.phone.trim()));
}

function landlordCompanyFieldsMarkup(prefix, values) {
  return `
    <div class="field-group">
      <label for="contract-field-${prefix}ClientNumber">Internal client number</label>
      <div class="contract-number-input">
        <span>#</span><input id="contract-field-${prefix}ClientNumber" name="${prefix}ClientNumber" value="${escapeHtml(values.clientNumber)}" placeholder="E.g. '1234'" inputmode="numeric" required />
      </div>
    </div>
    <div class="contract-editor-grid">
      ${contractEditorField("Company name", `${prefix}Name`, values.name, { required: true, placeholder: "E.g. 'Google'" })}
      ${contractEditorField("VAT Number", `${prefix}Vat`, values.vat, { required: true, placeholder: "E.g. 'BE0123456789'" })}
    </div>
    ${contractEditorField("Address", `${prefix}Address`, values.address, { required: true, placeholder: "E.g. 'Statestreet road 1'" })}
    <div class="contract-editor-grid">
      ${contractEditorField("ZIP", `${prefix}Zip`, values.zip, { required: true, placeholder: "E.g. '1050'" })}
      ${contractEditorField("City", `${prefix}City`, values.city, { required: true, placeholder: "E.g. 'København'" })}
    </div>
  `;
}

function landlordGeneralMarkup(editor) {
  return `
    ${sectionDividerMarkup("COMPANY INFORMATION", { className: "section-divider--editor" })}
    ${landlordCompanyFieldsMarkup("landlord", editor.details)}
    ${
      editor.accountId
        ? `
          ${sectionDividerMarkup("PAYMENT ENTITY", { className: "section-divider--editor" })}
          ${policyToggleCard("landlordThirdParty", "Third party payment entity", editor.thirdParty, {
            description: "Enable this in case the payment entity differs from the landlord account",
            content: landlordCompanyFieldsMarkup("payment", editor.payment),
          })}
        `
        : ""
    }
  `;
}

function landlordContactsMarkup(editor) {
  const showError = editor.attempted && !hasValidLandlordContact(editor);
  return `
    ${sectionDividerMarkup("CONTACTS FOR THIS LANDLORD ACCOUNT", {
      className: "section-divider--facility",
      actionMarkup: '<button class="facility-inline-action" type="button" data-add-landlord-contact><img class="circle-plus-icon" src="assets/circle-plus(fa-regular).svg" alt="" />Add Contact</button>',
    })}
    ${
      showError && editor.contacts.length
        ? `<div class="facility-contact-validation-alert" role="alert">
            <span class="facility-contact-validation-alert-icon" aria-hidden="true">!</span>
            <span>Provide at least 1 contact with a name and an e-mail address or telephone number</span>
          </div>`
        : ""
    }
    ${
      editor.contacts.length
        ? `<div class="facility-contacts-list">${editor.contacts
            .map((contact, index) => facilityContactCardMarkup(contact, index, { showRoles: false }))
            .join("")}</div>`
        : `
          <div class="contract-facility-empty${showError ? " has-error" : ""}"${showError ? ' role="alert"' : ""}>
            <img class="contract-facility-empty-illustration" src="assets/no-results.svg" alt="" />
            <span><strong>No contacts specified</strong><small>A landlord account requires at least one contact.</small></span>
          </div>
        `
    }
  `;
}

function landlordAccountPanelContentMarkup(editor) {
  const contactsValid = hasValidLandlordContact(editor);
  const tabButton = (tab, label, dot = "") => `
    <button type="button" class="${editor.tab === tab ? "is-active" : ""}" role="tab" aria-selected="${editor.tab === tab}" data-landlord-tab="${tab}">${label}${dot}</button>
  `;
  return `
    <div class="contract-editor-content facility-create-content">
      <div class="facility-create-tabs facility-create-tabs--two" role="tablist" aria-label="Landlord account sections">
        ${tabButton("general", "General")}
        ${tabButton("contacts", "Contacts", `<span class="facility-tab-dot"${contactsValid ? " hidden" : ""}></span>`)}
      </div>
      <section class="facility-tab-panel contract-editor-content" data-landlord-tab-panel="general"${editor.tab === "general" ? "" : " hidden"}>
        ${landlordGeneralMarkup(editor)}
      </section>
      <section class="facility-tab-panel facility-tab-content" data-landlord-tab-panel="contacts"${editor.tab === "contacts" ? "" : " hidden"}>
        ${landlordContactsMarkup(editor)}
      </section>
    </div>
  `;
}

function bindPolicyMapping() {
  const policy = contractCreationDraft.policy;
  const main = document.querySelector(".contract-create-main");
  const form = document.querySelector("#contract-policy-form");
  const panel = document.querySelector(".contract-landlord-component");
  const panelForm = panel.querySelector("#contract-landlord-form");
  const panelContent = panel.querySelector(".slide-panel-content");
  let editor = landlordEditorFor(null);
  let panelTrigger = null;
  const rerenderStructure = new Set(["recipientDiffers", "physicalPermitsEnabled", "guestPermitsEnabled"]);

  const renderForm = (focusSelector) => {
    const scrollTop = main.scrollTop;
    form.innerHTML = policyMappingFormMarkup(policy);
    main.scrollTop = scrollTop;
    if (focusSelector) form.querySelector(focusSelector)?.focus({ preventScroll: true });
  };

  const closeDropdowns = (except) => {
    form.querySelectorAll("[data-search-select]").forEach((picker) => {
      if (picker === except) return;
      picker.querySelector("[data-search-select-dropdown]").hidden = true;
      picker.querySelector("[data-search-select-trigger]").setAttribute("aria-expanded", "false");
    });
  };

  const renderSearchResults = (picker) => {
    const input = picker.querySelector("[data-search-select-input]");
    picker.querySelector("[data-search-select-query-clear]").hidden = !input.value;
    picker.querySelector("[data-search-select-results]").innerHTML = policySearchResultsMarkup(
      picker.dataset.searchSelect,
      input.value,
      policy,
    );
  };

  const openDropdown = (picker) => {
    closeDropdowns(picker);
    picker.querySelector("[data-search-select-dropdown]").hidden = false;
    picker.querySelector("[data-search-select-trigger]").setAttribute("aria-expanded", "true");
    renderSearchResults(picker);
    picker.querySelector("[data-search-select-input]").focus();
  };

  const selectLandlordAccount = (account) => {
    policy.landlordAccountId = account?.id || "";
    policy.mainContact = account?.contacts[0]?.name || "";
    policy.inspector = account?.contacts[0]?.name || "";
  };

  const selectExternalCompany = (company) => {
    policy.externalCompanyId = company?.id || "";
    policy.externalInspector = company?.inspectors[0] || "";
  };

  const selectPaymentEntityCompany = (company) => {
    policy.paymentEntityExternalCompanyId = company?.id || "";
  };

  const pickerSelectors = {
    landlord: '[data-search-select="landlord"] [data-search-select-trigger]',
    external: '[data-search-select="external"] [data-search-select-trigger]',
    paymentEntity: '[data-search-select="paymentEntity"] [data-search-select-trigger]',
  };

  const updateLandlordTabDot = () => {
    panel.querySelector('[data-landlord-tab="contacts"] .facility-tab-dot').hidden = hasValidLandlordContact(editor);
  };

  const selectLandlordTab = (tab) => {
    editor.tab = tab;
    panel.querySelectorAll("[data-landlord-tab]").forEach((button) => {
      const selected = button.dataset.landlordTab === tab;
      button.classList.toggle("is-active", selected);
      button.setAttribute("aria-selected", String(selected));
    });
    panel.querySelectorAll("[data-landlord-tab-panel]").forEach((section) => {
      section.hidden = section.dataset.landlordTabPanel !== tab;
    });
  };

  const renderLandlordGeneral = () => {
    panel.querySelector('[data-landlord-tab-panel="general"]').innerHTML = landlordGeneralMarkup(editor);
  };

  const renderLandlordContacts = () => {
    panel.querySelector('[data-landlord-tab-panel="contacts"]').innerHTML = landlordContactsMarkup(editor);
    updateLandlordTabDot();
  };

  const openLandlordPanel = (account, tab, trigger) => {
    editor = landlordEditorFor(account, tab);
    panelTrigger = trigger;
    panelContent.innerHTML = landlordAccountPanelContentMarkup(editor);
    panel.querySelector(".slide-panel-header h2").textContent = account ? "Edit Landlord Account" : "Create Landlord Account";
    panel.querySelector(".panel-save").textContent = account ? "Save changes" : "Create Landlord Account";
    panel.hidden = false;
    document.body.classList.add("panel-open");
    requestAnimationFrame(() => panel.classList.add("is-open"));
    panel.querySelector(".panel-close").focus();
  };

  const closeLandlordPanel = (focusTarget = panelTrigger) => {
    panel.classList.remove("is-open");
    panel.hidden = true;
    document.body.classList.remove("panel-open");
    if (focusTarget?.isConnected) focusTarget.focus({ preventScroll: true });
  };

  main.addEventListener("click", (event) => {
    if (!event.target.closest("[data-search-select]")) closeDropdowns();
  });

  form.addEventListener("click", (event) => {
    const button = event.target.closest("button");
    if (!button) return;
    const picker = button.closest("[data-search-select]");

    if (button.matches("[data-search-select-trigger]")) {
      if (picker.querySelector("[data-search-select-dropdown]").hidden) openDropdown(picker);
      else closeDropdowns();
      return;
    }
    if (button.matches("[data-search-select-clear]")) {
      if (picker.dataset.searchSelect === "landlord") selectLandlordAccount(null);
      else if (picker.dataset.searchSelect === "external") selectExternalCompany(null);
      else selectPaymentEntityCompany(null);
      renderForm(pickerSelectors[picker.dataset.searchSelect]);
      return;
    }
    if (button.matches("[data-search-select-query-clear]")) {
      const input = picker.querySelector("[data-search-select-input]");
      input.value = "";
      renderSearchResults(picker);
      input.focus();
      return;
    }
    if (button.matches("[data-search-select-option]")) {
      const id = button.dataset.searchSelectOption;
      if (picker.dataset.searchSelect === "landlord") selectLandlordAccount(findLandlordAccount(id));
      else if (picker.dataset.searchSelect === "external") selectExternalCompany(findExternalCompany(id));
      else selectPaymentEntityCompany(findExternalCompany(id));
      renderForm(pickerSelectors[picker.dataset.searchSelect]);
      return;
    }
    if (button.matches("[data-create-landlord]")) {
      closeDropdowns();
      openLandlordPanel(null, "general", button);
      return;
    }
    if (button.matches("[data-edit-landlord]")) {
      openLandlordPanel(findLandlordAccount(policy.landlordAccountId), "general", button);
      return;
    }
    if (button.matches("[data-edit-inspector]")) {
      openLandlordPanel(findLandlordAccount(policy.landlordAccountId), "contacts", button);
      return;
    }
    if (button.matches("[data-edit-external]")) {
      openDropdown(form.querySelector('[data-search-select="external"]'));
    }
  });

  form.addEventListener("keydown", (event) => {
    const picker = event.target.closest("[data-search-select]");
    if (!picker) return;
    const trigger = picker.querySelector("[data-search-select-trigger]");
    const dropdown = picker.querySelector("[data-search-select-dropdown]");
    if (event.key === "Escape" && !dropdown.hidden) {
      event.preventDefault();
      closeDropdowns();
      trigger.focus();
      return;
    }
    if (event.target === trigger && event.key === "ArrowDown") {
      event.preventDefault();
      openDropdown(picker);
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      const options = [...picker.querySelectorAll("[data-search-select-option]")];
      if (!options.length) return;
      event.preventDefault();
      const currentIndex = options.indexOf(document.activeElement);
      const nextIndex =
        event.key === "ArrowDown"
          ? Math.min(currentIndex + 1, options.length - 1)
          : currentIndex <= 0
            ? -1
            : currentIndex - 1;
      (nextIndex < 0 ? picker.querySelector("[data-search-select-input]") : options[nextIndex]).focus();
    }
  });

  form.addEventListener("input", (event) => {
    const target = event.target;
    if (target.matches("[data-search-select-input]")) {
      renderSearchResults(target.closest("[data-search-select]"));
      return;
    }
    if (target.name in policy && target.type !== "checkbox" && target.type !== "radio") {
      policy[target.name] = target.value;
    }
  });

  form.addEventListener("change", (event) => {
    const target = event.target;
    if (!(target.name in policy)) return;
    if (target.type === "checkbox") {
      policy[target.name] = target.checked;
      if (rerenderStructure.has(target.name)) renderForm(`[name="${target.name}"]`);
      return;
    }
    policy[target.name] = target.value;
    if (target.type === "radio") renderForm(`[name="${target.name}"][value="${target.value}"]`);
  });

  form.addEventListener("submit", (event) => event.preventDefault());
  document.querySelector("[data-next-cancellation]").addEventListener("click", () => {
    window.location.hash = "/contracts/new/cancellation";
  });

  panel.querySelector(".panel-close").addEventListener("click", () => closeLandlordPanel());
  panel.querySelector(".panel-cancel").addEventListener("click", () => closeLandlordPanel());
  panel.querySelector(".panel-backdrop").addEventListener("click", () => closeLandlordPanel());
  panel.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    const openSuggestions = panel.querySelector(".facility-contact-suggestions:not([hidden])");
    if (openSuggestions) {
      openSuggestions.hidden = true;
      return;
    }
    closeLandlordPanel();
  });

  panel.addEventListener("click", (event) => {
    const target = event.target.closest("button");
    if (!target) return;
    if (target.matches("[data-landlord-tab]")) {
      selectLandlordTab(target.dataset.landlordTab);
      return;
    }
    if (target.matches("[data-add-landlord-contact]")) {
      editor.contacts.push({ name: "", email: "", phone: "", note: "", noteOpen: false, selected: false });
      renderLandlordContacts();
      panel.querySelector(`[data-contact-field="name"][data-contact-index="${editor.contacts.length - 1}"]`).focus();
      return;
    }
    const removeIndex = target.dataset.removeContact;
    if (removeIndex !== undefined) {
      editor.contacts.splice(Number(removeIndex), 1);
      renderLandlordContacts();
      panel.querySelector("[data-add-landlord-contact]").focus();
      return;
    }
    const noteIndex = target.dataset.toggleContactNote;
    if (noteIndex !== undefined) {
      const contact = editor.contacts[Number(noteIndex)];
      contact.noteOpen = !contact.noteOpen;
      if (!contact.noteOpen) contact.note = "";
      renderLandlordContacts();
      return;
    }
    const suggestionIndex = target.dataset.contactSuggestion;
    if (suggestionIndex !== undefined) {
      const contactIndex = Number(target.dataset.contactIndex);
      if (suggestionIndex === "new") {
        target.closest(".facility-contact-suggestions").hidden = true;
        panel.querySelector(`[data-contact-field="email"][data-contact-index="${contactIndex}"]`).focus();
        return;
      }
      const person = knownFacilityContacts[Number(suggestionIndex)];
      Object.assign(editor.contacts[contactIndex], {
        name: person.name,
        email: person.email,
        phone: person.phone,
        initials: person.initials,
        selected: true,
      });
      renderLandlordContacts();
    }
  });

  panel.addEventListener("input", (event) => {
    const target = event.target;
    const companyField = target.name?.match(/^(landlord|payment)(ClientNumber|Name|Vat|Address|Zip|City)$/);
    if (companyField) {
      const group = companyField[1] === "landlord" ? editor.details : editor.payment;
      group[companyField[2][0].toLowerCase() + companyField[2].slice(1)] = target.value;
      target.setCustomValidity("");
      return;
    }
    const contactIndex = target.dataset.contactIndex;
    const contactField = target.dataset.contactField;
    if (contactIndex === undefined || !contactField) return;
    editor.contacts[Number(contactIndex)][contactField] = target.value;
    updateLandlordTabDot();
    if (contactField !== "name") return;
    const suggestions = panel.querySelector(`[data-contact-suggestions="${contactIndex}"]`);
    const query = target.value.trim().toLowerCase();
    if (!query) {
      suggestions.hidden = true;
      suggestions.innerHTML = "";
      return;
    }
    const matches = knownFacilityContacts
      .map((person, index) => ({ person, index }))
      .filter(({ person }) => person.name.toLowerCase().includes(query));
    suggestions.innerHTML = `
      ${matches.map(({ person, index }) => `<button type="button" data-contact-suggestion="${index}" data-contact-index="${contactIndex}"><strong>${escapeHtml(person.name)}</strong><small>${escapeHtml([person.email, person.phone].filter(Boolean).join(" · "))}</small></button>`).join("")}
      <button type="button" data-contact-suggestion="new" data-contact-index="${contactIndex}"><strong>Add new contact</strong><small>Use the contact details entered here</small></button>
    `;
    suggestions.hidden = false;
  });

  panel.addEventListener("change", (event) => {
    if (event.target.name !== "landlordThirdParty") return;
    editor.thirdParty = event.target.checked;
    renderLandlordGeneral();
    panel.querySelector('[name="landlordThirdParty"]').focus();
  });

  panelForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const fields = ["ClientNumber", "Name", "Vat", "Address", "Zip", "City"];
    const fieldNames = [
      ...fields.map((field) => `landlord${field}`),
      ...(editor.thirdParty ? fields.map((field) => `payment${field}`) : []),
    ];
    const clientNumberInput = panelForm.elements.namedItem("landlordClientNumber");
    const clientNumber = clientNumberInput.value.trim();
    const duplicate = landlordAccounts.some((account) => account.id === clientNumber && account.id !== editor.accountId);
    clientNumberInput.setCustomValidity(duplicate ? "This internal client number is already used by another landlord account" : "");
    const invalidField = fieldNames
      .map((name) => panelForm.elements.namedItem(name))
      .find((field) => !field.value.trim() || !field.checkValidity());
    if (invalidField) {
      selectLandlordTab("general");
      invalidField.focus();
      invalidField.reportValidity();
      return;
    }

    editor.attempted = true;
    if (!hasValidLandlordContact(editor)) {
      selectLandlordTab("contacts");
      renderLandlordContacts();
      panel.querySelector("[data-add-landlord-contact]").focus();
      return;
    }
    const invalidEmail = [...panel.querySelectorAll('[data-contact-field="email"]')].find((input) => !input.validity.valid);
    if (invalidEmail) {
      selectLandlordTab("contacts");
      invalidEmail.focus();
      invalidEmail.reportValidity();
      return;
    }

    const company = (values) => ({
      name: values.name.trim(),
      vat: values.vat.trim(),
      address: values.address.trim(),
      zip: values.zip.trim(),
      city: values.city.trim(),
    });
    const account = {
      id: clientNumber,
      ...company(editor.details),
      contacts: editor.contacts
        .filter((contact) => contact.name.trim() && (contact.email.trim() || contact.phone.trim()))
        .map((contact) => ({ ...contact, name: contact.name.trim(), selected: true })),
      paymentEntity: editor.thirdParty ? { id: editor.payment.clientNumber.trim(), ...company(editor.payment) } : null,
    };
    const contactNames = account.contacts.map((contact) => contact.name);
    const existingIndex = landlordAccounts.findIndex((item) => item.id === editor.accountId);

    if (existingIndex >= 0) {
      landlordAccounts[existingIndex] = account;
      if (policy.landlordAccountId === editor.accountId) {
        policy.landlordAccountId = account.id;
        if (!contactNames.includes(policy.mainContact)) policy.mainContact = contactNames[0];
        if (!contactNames.includes(policy.inspector)) policy.inspector = contactNames[0];
      }
    } else {
      landlordAccounts.push(account);
      selectLandlordAccount(account);
    }

    closeLandlordPanel(null);
    renderForm(pickerSelectors.landlord);
    showToast(
      existingIndex >= 0 ? "Landlord Account updated" : "Landlord Account created",
      existingIndex >= 0
        ? `Successfully updated the Landlord Account '${account.name}'`
        : `Successfully created and selected the Landlord Account '${account.name}'`,
      "right",
    );
  });
}

function copyFacilityRecord(facility) {
  return {
    ...facility,
    details: { ...facility.details },
    zones: facility.zones.map((zone) => ({ ...zone })),
    contacts: facility.contacts.map((contact) => ({ ...contact })),
  };
}

function highlightFacilityMatch(value, query) {
  const searchTerm = query.trim();
  if (!searchTerm) return escapeHtml(value);
  const expression = new RegExp(`(${searchTerm.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")})`, "gi");
  return String(value)
    .split(expression)
    .map((part) =>
      part.toLowerCase() === searchTerm.toLowerCase()
        ? `<mark class="facility-search-highlight">${escapeHtml(part)}</mark>`
        : escapeHtml(part),
    )
    .join("");
}

function facilitySearchResultMarkup(facility, query, isMapped) {
  return `
    <button class="contract-facility-result${isMapped ? " is-mapped" : ""}" type="button" data-facility-id="${escapeHtml(facility.id)}"${isMapped ? " disabled" : ""}>
      <span class="contract-facility-result-copy">
        <strong>${highlightFacilityMatch(facility.name, query)} – #${highlightFacilityMatch(facility.number, query)}</strong>
        <small>${highlightFacilityMatch(facility.address, query)}</small>
      </span>
      <span class="contract-facility-result-action"><img src="assets/arrow-right-to-line (fa-regular).svg" alt="" /></span>
    </button>
  `;
}

function mappedFacilityCardMarkup(facility) {
  return `
    <article class="contract-mapped-facility">
      <header class="contract-mapped-facility-header">
        <button class="contract-mapped-facility-move" type="button" data-move-back-facility="${escapeHtml(facility.id)}" aria-label="Move ${escapeHtml(facility.name)} back to search" title="Move back">
          <img src="assets/arrow-left-to-line(fa-regular).svg" alt="" />
        </button>
        <strong>${escapeHtml(facility.name)} – #${escapeHtml(facility.number)}</strong>
        <button class="contract-mapped-facility-edit" type="button" data-edit-mapped-facility="${escapeHtml(facility.id)}" aria-label="Edit ${escapeHtml(facility.name)}" title="Edit facility">
          <img src="assets/pen(solid-fa).svg" alt="" />
        </button>
      </header>
      <span>${escapeHtml(facility.address)}</span>
      <div class="contract-mapped-facility-zones">
        ${facility.zones.map((zone) => {
          const used = Boolean(zone.mappedTo);
          const selected = Boolean(zone.selected) && !used;
          const tooltip = used ? `Zone already in use (${zoneContractLabel(zone)})` : "";
          return `
          <label class="contract-mapped-facility-zone${used ? " is-unavailable" : ""}"${tooltip ? ` title="${escapeHtml(tooltip)}"` : ""}>
            <input type="checkbox" data-mapped-zone="${escapeHtml(zone.id || zone.number)}" data-facility-id="${escapeHtml(facility.id)}"${selected ? " checked" : ""}${used ? " disabled" : ""} />
            <span class="contract-mapped-facility-zone-check" aria-hidden="true"></span>
            <span class="contract-mapped-facility-zone-copy">
              <strong>${escapeHtml(zone.name)}</strong>
              <small>#${escapeHtml(zone.id || zone.number)}</small>
            </span>
          </label>
          `;
        }).join("")}
      </div>
    </article>
  `;
}

function emptyContractDraft() {
  return {
    number: "",
    name: "",
    description: "",
    startDate: "2023-09-01",
    endDate: "",
    agreedSpots: "",
    mappedFacilities: [],
    createdFacilities: [],
    facilitySearchQuery: "",
    editingFacilityId: null,
    facilityTab: "general",
    facilityDetails: {
      number: "",
      name: "",
      address: "",
      zip: "",
      city: "",
      subdistrict: "",
      privateSharedRoad: false,
    },
    createdZones: [],
    facilityContacts: [],
    ownerLandlordError: false,
    policy: emptyPolicyDraft(),
    cancellation: emptyCancellationDraft(),
  };
}

const knownFacilityContacts = [
  { name: "John Appleseed", phone: "0032496640377", email: "", initials: "JA" },
  { name: "John Cena", phone: "", email: "john@matchbox.com", initials: "JC" },
  { name: "John Doe", phone: "0032496640377", email: "john.doe@gmail.com", initials: "JD" },
];

const facilityContactRoleOptions = [
  "Owner / Landlord",
  "Property Administrator",
  "Chairperson / Board Member",
  "Asset Manager / Property Manager",
  "Operations Manager",
  "Facility Manager",
  "Caretaker / Building Superintendent",
  "Parking Manager",
  "Site / Location Manager",
  "Administrative Contact",
];
function hasOwnerLandlordContact() {
  return contractCreationDraft.facilityContacts.some(
    (contact) =>
      contact.roles?.includes("Owner / Landlord") &&
      contact.name.trim() &&
      (contact.email.trim() || contact.phone.trim()),
  );
}

function facilityZonesContentMarkup() {
  const zones = contractCreationDraft.createdZones;
  return `
    ${sectionDividerMarkup("ZONES FOR THIS FACILITY", {
      className: "section-divider--facility",
      actionMarkup: `<button class="facility-inline-action" type="button" data-create-zone>
        <img class="circle-plus-icon" src="assets/circle-plus(fa-regular).svg" alt="" />
        <span>Create Zone</span>
      </button>`,
    })}
    ${
      zones.length
        ? `<div class="facility-zones-list">${zones
            .map((zone, index) => `
                <article class="facility-zone-card">
                  <div class="facility-zone-card-heading">
                    <strong>${escapeHtml(zone.name)}</strong>
                    <div class="facility-zone-card-actions">
                      <button class="facility-zone-action" type="button" data-edit-zone="${index}" aria-label="Edit zone ${escapeHtml(zone.name)}" title="Edit zone">
                        <img src="assets/pen(solid-fa).svg" alt="" />
                      </button>
                      <button class="facility-zone-action is-remove" type="button" data-remove-zone="${index}" aria-label="Remove zone ${escapeHtml(zone.name)}" title="Remove zone">
                        <svg viewBox="0 0 16 16" aria-hidden="true"><path d="M2.5 4h11M6 4V2.5h4V4M4 4.5l.5 9h7l.5-9M6.5 6.5v4.5M9.5 6.5v4.5" /></svg>
                      </button>
                    </div>
                  </div>
                  <span>#${escapeHtml(zone.number)} · ${escapeHtml(zone.accessType)}</span>
                  ${zone.commercialName ? `<small>${escapeHtml(zone.commercialName)}</small>` : ""}
                  ${zone.mappedTo ? `<small class="facility-zone-usage">Used in ${escapeHtml(zoneContractLabel(zone))}</small>` : ""}
                </article>
              `)
            .join("")}</div>`
        : `
          <div class="contract-facility-empty">
            <img class="contract-facility-empty-illustration" src="assets/no-results.svg" alt="" />
            <span><strong>No zones specified</strong><small>A facility requires at least one zone.</small></span>
          </div>
        `
    }
  `;
}

function zoneContractLabel(zone) {
  const contract = zone.mappedTo;
  if (typeof contract === "string") return contract;
  if (!contract) return "";
  return `${contract.name} – #${contract.id}`;
}

function zoneContractDetails(zone) {
  const contract = zone.mappedTo;
  if (typeof contract === "object" && contract) return contract;
  const match = typeof contract === "string" && contract.match(/^(.*?)\s*[-–]\s*#(.+)$/);
  return match ? { name: match[1], id: match[2] } : { name: String(contract || "another contract"), id: "" };
}

function facilityZoneDeleteModalMarkup() {
  return `
    <div class="contract-modal-layer" data-zone-delete-modal hidden>
      <button class="contract-modal-backdrop" type="button" data-zone-delete-dismiss aria-label="Close zone removal confirmation"></button>
      <section class="contract-modal facility-zone-delete-modal" role="alertdialog" aria-modal="true" aria-labelledby="facility-zone-delete-title" aria-describedby="facility-zone-delete-message">
        <header class="contract-modal-header">
          <h2 id="facility-zone-delete-title">Remove zone?</h2>
          <button class="panel-close contract-modal-close" type="button" data-zone-delete-dismiss aria-label="Close zone removal confirmation">×</button>
        </header>
        <p class="facility-zone-delete-message" id="facility-zone-delete-message"></p>
        <footer class="contract-modal-footer">
          <button class="panel-cancel" type="button" data-zone-delete-dismiss>Cancel</button>
          <button class="facility-zone-delete-confirm" type="button" data-zone-delete-confirm>Remove zone</button>
        </footer>
      </section>
    </div>
  `;
}

function sectionDividerMarkup(title, options = {}) {
  const headingTag = options.headingTag === "h2" ? "h2" : "span";
  const headingId = options.headingId ? ` id="${escapeHtml(options.headingId)}"` : "";
  const lineMarkup =
    options.showLine === false
      ? ""
      : `<span class="section-divider-line">${options.lineImage ? `<img src="${escapeHtml(options.lineImage)}" alt="" />` : ""}</span>`;
  const className = ["section-divider", options.className].filter(Boolean).map(escapeHtml).join(" ");
  return `
    <div class="${className}">
      <${headingTag}${headingId}>${escapeHtml(title)}${options.afterTitleMarkup || ""}</${headingTag}>
      ${lineMarkup}
      ${options.actionMarkup || ""}
    </div>
  `;
}

function facilityContactCardMarkup(contact, index, options = {}) {
  const contactValues = [contact.email, contact.phone].filter(Boolean).join("  •  ");
  const initials = contact.initials || contact.name
    .split(/\s+/)
    .map((part) => part[0] || "")
    .join("")
    .slice(0, 2)
    .toUpperCase();
  const roles = Array.isArray(contact.roles) ? contact.roles : [];
  const roleHasError = Boolean(contact.roleError);
  const roleSelect = `
    <div class="facility-contact-role${roleHasError ? " has-error" : ""}">
      <span>Facility contact role</span>
      <button class="facility-contact-role-trigger" type="button" data-toggle-contact-roles="${index}" aria-label="Facility contact role" aria-haspopup="true" aria-expanded="false" aria-controls="facility-contact-role-menu-${index}" aria-invalid="${roleHasError}" aria-describedby="facility-contact-role-error-${index}">
        <span data-contact-role-summary>${escapeHtml(roles.length ? roles.join(", ") : "Select role(s)")}</span>
        <img src="assets/icon-dropdown.svg" alt="" />
      </button>
      <span class="facility-contact-role-error" id="facility-contact-role-error-${index}" data-contact-role-error${roleHasError ? "" : " hidden"} role="alert">The Facility contact role should not be empty</span>
      <div class="facility-contact-role-menu" id="facility-contact-role-menu-${index}" data-contact-role-menu hidden role="group" aria-label="Facility contact roles">
        ${facilityContactRoleOptions.map((role) => `
          <label>
            <input type="checkbox" value="${escapeHtml(role)}" data-contact-role-option data-contact-index="${index}"${roles.includes(role) ? " checked" : ""} />
            <span>${escapeHtml(role)}</span>
          </label>
        `).join("")}
      </div>
    </div>
  `;
  const roleMarkup = options.showRoles === false ? "" : roleSelect;
  const noteContent = contact.noteOpen
    ? `<textarea class="form-control facility-contact-note" data-contact-index="${index}" data-contact-field="note" placeholder="Enter a note">${escapeHtml(contact.note)}</textarea>`
    : "";
  const noteButton = `<button class="facility-contact-note-button" type="button" data-toggle-contact-note="${index}"><span aria-hidden="true">+</span>${contact.noteOpen ? "Remove note" : "Add note"}</button>`;

  if (contact.selected) {
    return `
      <article class="facility-contact-card">
        <div class="facility-contact-summary">
          <span class="facility-contact-avatar">${escapeHtml(initials)}</span>
          <span class="facility-contact-summary-copy"><strong>${escapeHtml(contact.name)}</strong><small>${escapeHtml(contactValues)}</small></span>
          <button class="facility-contact-remove" type="button" data-remove-contact="${index}" aria-label="Remove ${escapeHtml(contact.name)}">×</button>
        </div>
        ${roleMarkup}
        ${noteButton}
        ${noteContent}
      </article>
    `;
  }

  return `
    <article class="facility-contact-card is-editing">
      <div class="facility-contact-input">
        <label for="facility-contact-name-${index}">Contact name</label>
        <input id="facility-contact-name-${index}" class="form-control" type="text" data-contact-index="${index}" data-contact-field="name" value="${escapeHtml(contact.name)}" placeholder="E.g. 'John Doe'" autocomplete="off" />
        <div class="facility-contact-suggestions" data-contact-suggestions="${index}" hidden></div>
      </div>
      <button class="facility-contact-remove" type="button" data-remove-contact="${index}" aria-label="Remove contact">×</button>
      <div class="facility-contact-fields">
        <label class="facility-contact-input">
          <span>E-mail address</span>
          <input class="form-control" type="email" data-contact-index="${index}" data-contact-field="email" value="${escapeHtml(contact.email)}" placeholder="E.g. 'john.doe@gmail.com'" />
        </label>
        <label class="facility-contact-input">
          <span>Telephone</span>
          <input class="form-control" type="tel" data-contact-index="${index}" data-contact-field="phone" value="${escapeHtml(contact.phone)}" placeholder="E.g. '0032497563243'" />
        </label>
      </div>
      ${roleMarkup}
      ${noteButton}
      ${noteContent}
    </article>
  `;
}

function facilityContactsContentMarkup() {
  const contacts = contractCreationDraft.facilityContacts;
  return `
    ${sectionDividerMarkup("CONTACTS FOR THIS FACILITY", {
      className: "section-divider--facility",
      actionMarkup: '<button class="facility-inline-action" type="button" data-add-facility-contact><img class="circle-plus-icon" src="assets/circle-plus(fa-regular).svg" alt="" />Add Contact</button>',
    })}
    ${
      contractCreationDraft.ownerLandlordError
        ? `<div class="facility-contact-validation-alert" data-owner-landlord-error role="alert">
            <span class="facility-contact-validation-alert-icon" aria-hidden="true">!</span>
            <span>Provide at least 1 Owner / Landlord role for contacts</span>
          </div>`
        : ""
    }
    ${
      contacts.length
        ? `<div class="facility-contacts-list">${contacts.map((contact, index) => facilityContactCardMarkup(contact, index)).join("")}</div>`
        : `
          <div class="contract-facility-empty">
            <img class="contract-facility-empty-illustration" src="assets/no-results.svg" alt="" />
            <span><strong>No contacts specified</strong><small>A new facility requires at least one contact with the Owner / Landlord role.</small></span>
          </div>
        `
    }
  `;
}

function facilityCreationPanelMarkup() {
  const draft = contractCreationDraft;
  const details = draft.facilityDetails;
  const selectedTab = draft.facilityTab;
  const ownerLandlordContactExists = hasOwnerLandlordContact();
  const content = `
    <div class="contract-editor-content facility-create-content">
      <div class="facility-create-tabs" role="tablist" aria-label="Facility sections">
        <button type="button" class="${selectedTab === "general" ? "is-active" : ""}" role="tab" aria-selected="${selectedTab === "general"}" data-facility-tab="general">General</button>
        <button type="button" class="${selectedTab === "zones" ? "is-active" : ""}" role="tab" aria-selected="${selectedTab === "zones"}" data-facility-tab="zones">
          Zones<span class="facility-tab-dot"${draft.createdZones.length ? " hidden" : ""}></span>
        </button>
        <button type="button" class="${selectedTab === "contacts" ? "is-active" : ""}" role="tab" aria-selected="${selectedTab === "contacts"}" data-facility-tab="contacts">
          Contacts<span class="facility-tab-dot"${ownerLandlordContactExists ? " hidden" : ""}></span>
        </button>
      </div>
      <section class="facility-tab-panel contract-editor-content facility-general-content" data-facility-tab-panel="general"${selectedTab !== "general" ? " hidden" : ""}>
        <div class="contract-editor-grid">
          ${contractEditorField("Facility number", "facilityNumber", details.number, { required: true })}
          ${contractEditorField("Facility name", "facilityName", details.name, { required: true })}
        </div>
        ${sectionDividerMarkup("LOCATION", { className: "section-divider--editor" })}
        ${contractEditorField("Address", "facilityAddress", details.address, { required: true })}
        <div class="contract-editor-grid">
          ${contractEditorField("ZIP", "facilityZip", details.zip, { required: true })}
          ${contractEditorField("City", "facilityCity", details.city, { required: true })}
        </div>
        <div class="field-group">
          <label for="contract-field-facilitySubdistrict">Subdistrict (optional)</label>
          ${selectControlMarkup(`
            <select id="contract-field-facilitySubdistrict" class="form-control select-control" name="facilitySubdistrict">
              <option value="">Select a subdistrict</option>
              <option value="25 - Sydlige Nordsjælland"${details.subdistrict === "25 - Sydlige Nordsjælland" ? " selected" : ""}>25 - Sydlige Nordsjælland</option>
              <option value="01 - København"${details.subdistrict === "01 - København" ? " selected" : ""}>01 - København</option>
              <option value="10 - Aarhus"${details.subdistrict === "10 - Aarhus" ? " selected" : ""}>10 - Aarhus</option>
            </select>
          `)}
        </div>
        <div class="contract-facility-manager"${details.subdistrict ? "" : " hidden"} data-facility-manager><strong>JD</strong><span><b>John Doe</b><small>Enforcement regional manager</small></span></div>
        <label class="contract-editor-checkbox"><input type="checkbox" name="privateSharedRoad"${details.privateSharedRoad ? " checked" : ""} />Private shared road</label>
      </section>
      <section class="facility-tab-panel facility-tab-content" data-facility-tab-panel="zones"${selectedTab !== "zones" ? " hidden" : ""}>
        ${facilityZonesContentMarkup()}
      </section>
      <section class="facility-tab-panel facility-tab-content" data-facility-tab-panel="contacts"${selectedTab !== "contacts" ? " hidden" : ""}>
        ${facilityContactsContentMarkup()}
      </section>
    </div>
  `;
  return slideOutPanelMarkup("Create Facility", content, {
    componentClass: "contract-facility-create-component",
    formClass: "contract-facility-create-form",
    formId: "contract-facility-create-form",
    titleId: "contract-facility-create-title",
    noValidate: true,
  });
}

function facilityZonePanelMarkup() {
  const nextZoneNumber = `${contractCreationDraft.number}_${contractCreationDraft.createdZones.length + 1}`;
  const content = `
    <div class="contract-editor-content facility-zone-content">
      <div class="field-group">
        <label for="facility-zone-number">Zone number</label>
        <div class="contract-number-input">
          <span>#</span><input id="facility-zone-number" name="zoneNumber" value="${escapeHtml(nextZoneNumber)}" required />
        </div>
      </div>
      ${contractEditorField("Zone search name", "zoneName", "", { required: true })}
      ${contractEditorField("Zone commercial name (optional)", "zoneCommercialName", "", { placeholder: "E.g. 'Ipsum'" })}
      <div class="field-group">
        <label for="facility-zone-description">Zone description (optional)</label>
        <textarea id="facility-zone-description" class="form-control contract-editor-textarea" name="zoneDescription" placeholder="Enter a description"></textarea>
      </div>
      ${sectionDividerMarkup("ACCESS TYPE", { className: "section-divider--editor" })}
      <div class="facility-zone-radio-row">
        <label><input type="radio" name="zoneAccessType" value="Non-barrier access" checked />Non-barrier access</label>
        <label><input type="radio" name="zoneAccessType" value="Barrier access" />Barrier access</label>
      </div>
      ${sectionDividerMarkup("ENFORCEMENT METHOD", { className: "section-divider--editor" })}
      <div class="facility-zone-checkboxes">
        <label><input type="checkbox" name="zoneDigitalPermit" checked />Digital permit</label>
        <label><input type="checkbox" name="zonePayment" />Payment</label>
        <label><input type="checkbox" name="zonePhysicalPermit" />Physical permit</label>
        <label><input type="checkbox" name="zoneParkingDisc" />Parking disc</label>
        <label><input type="checkbox" name="zoneParkingBays" checked />Parking bays</label>
        <label><input type="checkbox" name="zoneConfinedAreas" />Confined areas</label>
      </div>
    </div>
  `;
  return slideOutPanelMarkup("Create Zone", content, {
    componentClass: "contract-facility-zone-component",
    formClass: "contract-facility-zone-form",
    formId: "contract-facility-zone-form",
    titleId: "contract-facility-zone-title",
  });
}

function detailCardHeading(title, icon, actionMarkup = "", headingId = "") {
  const idAttribute = headingId ? ` id="${escapeHtml(headingId)}"` : "";
  return `
    <div class="detail-card-heading">
      <span class="icon-box"><img src="assets/${icon}" alt="" /></span>
      <h2${idAttribute}>${escapeHtml(title)}</h2>
      ${actionMarkup}
    </div>
  `;
}

function contractDetailRow(label, value, options = {}) {
  const valueMarkup = options.valueMarkup || `<span>${escapeHtml(value)}</span>`;
  const content = options.secondary
    ? `${valueMarkup}<small>${escapeHtml(options.secondary)}</small>`
    : valueMarkup;
  const tooltip = options.info ? contractInfoTooltipMarkup(label) : "";

  return detailRowMarkup(label, `${content}${tooltip}`, {
    className: `contract-detail-row${options.description ? " contract-description-row" : ""}`,
    valueClassName: options.secondary ? "contract-detail-value-stacked" : "",
  });
}

function contractBooleanMarkup(value) {
  const label = value ? "Yes" : "No";
  const icon = value ? "icon-status-yes.svg" : "icon-status-no.svg";
  return `<span class="contract-boolean-value"><img src="assets/${icon}" alt="" /><span>${label}</span></span>`;
}

function contractInfoTooltipMarkup(label) {
  const tooltipId = `contract-info-${label.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
  return `
    <span class="contract-info-tooltip-wrap">
      <button class="contract-info-trigger" type="button" aria-label="More information about ${escapeHtml(label)}" aria-describedby="${tooltipId}">
        <img src="assets/icon-info.svg" alt="" />
      </button>
      <span class="contract-info-tooltip" id="${tooltipId}" role="tooltip">Lorem ipsum</span>
    </span>
  `;
}

function contractSectionHeading(title, icon, editSection = "") {
  const editButton = editSection
    ? `<button class="outline-button edit-button" type="button" data-contract-edit="${editSection}">Edit</button>`
    : "";
  return detailCardHeading(title, icon, editButton);
}

function contractFacilities(contract) {
  if (Array.isArray(contract.facilities)) return contract.facilities;
  return (contract.facilityIds || [])
    .map((id) => facilityFixtures.find((facility) => facility.id === id))
    .filter(Boolean);
}

function contractProducts(contract) {
  const zoneIds = new Set(
    contractFacilities(contract).flatMap((facility) =>
      facility.zones
        .filter((zone) => zone.selected !== false && !zone.mappedTo)
        .map((zone) => zone.id),
    ),
  );
  return productAllocations.filter((product) => product.zoneIds?.some((zoneId) => zoneIds.has(zoneId)));
}

function emptyContractPermitAdministrator() {
  return { ...emptyProductAdministrator(), scope: "contract", facilityId: "", productId: "" };
}

function contractAdministratorScopeField(label, field, value, options, index, errors) {
  const name = `admin-${index}-${field}`;
  const error = errors[name];
  return `
    <div class="contract-create-field${error ? " has-error" : ""}" data-product-field="${name}">
      <label for="contract-admin-${name}">${escapeHtml(label)}</label>
      ${selectControlMarkup(`
        <select id="contract-admin-${name}" class="form-control select-control" name="${name}" data-admin-index="${index}" data-admin-field="${field}" aria-invalid="${Boolean(error)}"${error ? ` aria-describedby="product-field-${name}-error"` : ""}>
          <option value="">Select ${escapeHtml(label.toLowerCase())}</option>
          ${options
            .map(
              (option) =>
                `<option value="${escapeHtml(option.value)}"${option.value === value ? " selected" : ""}>${escapeHtml(option.label)}</option>`,
            )
            .join("")}
        </select>
      `)}
      ${productFieldError(name, errors)}
    </div>
  `;
}

function contractAdministratorScopeMarkup(admin, index, errors, facilities, products) {
  const scopeOptions = [
    { value: "contract", label: "Contract" },
    { value: "facility", label: "Parking facility" },
    { value: "product", label: "Product" },
  ];
  const scopeName = `admin-${index}-scope`;
  const scopeError = errors[scopeName];
  let targetMarkup = "";

  if (admin.scope === "facility") {
    if (facilities.length > 1) {
      targetMarkup = contractAdministratorScopeField(
        "Parking facility",
        "facilityId",
        admin.facilityId,
        facilities.map((facility) => ({ value: facility.id, label: `${facility.name} – #${facility.number}` })),
        index,
        errors,
      );
    } else if (facilities.length === 1) {
      targetMarkup = `<p class="contract-admin-scope-summary">${escapeHtml(facilities[0].name)} – #${escapeHtml(facilities[0].number)}</p>`;
    }
  } else if (admin.scope === "product") {
    if (products.length > 1) {
      targetMarkup = contractAdministratorScopeField(
        "Product",
        "productId",
        admin.productId,
        products.map((product) => ({ value: product.id, label: product.name })),
        index,
        errors,
      );
    } else if (products.length === 1) {
      targetMarkup = `<p class="contract-admin-scope-summary">${escapeHtml(products[0].name)}</p>`;
    }
  }

  return `
    <div class="contract-admin-scope-fields">
      <div class="contract-create-field${scopeError ? " has-error" : ""}" data-product-field="${scopeName}">
        <label for="contract-admin-${scopeName}">Operating level</label>
        ${selectControlMarkup(`
          <select id="contract-admin-${scopeName}" class="form-control select-control" name="${scopeName}" data-admin-index="${index}" data-admin-field="scope" aria-invalid="${Boolean(scopeError)}"${scopeError ? ` aria-describedby="product-field-${scopeName}-error"` : ""}>
            ${scopeOptions
              .map((option) => {
                const unavailable =
                  (option.value === "facility" && facilities.length === 0) ||
                  (option.value === "product" && products.length === 0);
                return `<option value="${option.value}"${admin.scope === option.value ? " selected" : ""}${unavailable ? " disabled" : ""}>${option.label}${unavailable ? " (not available)" : ""}</option>`;
              })
              .join("")}
          </select>
        `)}
        ${productFieldError(scopeName, errors)}
      </div>
      ${targetMarkup}
    </div>
  `;
}

function contractPermitAdministratorCardMarkup(admin, contract) {
  const initials = `${admin.firstName.charAt(0)}${admin.lastName.charAt(0)}`.toUpperCase();
  const facility = contractFacilities(contract).find((item) => item.id === admin.facilityId);
  const product = contractProducts(contract).find((item) => item.id === admin.productId);
  const scopeLabel =
    admin.scope === "facility" && facility
      ? `${facility.name} – #${facility.number}`
      : admin.scope === "product" && product
        ? product.name
        : `Contract – #${contract.number}`;
  const scopeIcon = admin.scope === "contract" ? "icon-contract-general.svg" : "icon-location.svg";
  return `
    <article class="contract-permit-admin-card" aria-label="Permit administrator ${escapeHtml(`${admin.firstName} ${admin.lastName}`)}">
      <span class="contract-permit-admin-avatar" aria-hidden="true">${escapeHtml(initials)}</span>
      <span class="contract-permit-admin-copy">
        <strong>${escapeHtml(`${admin.firstName} ${admin.lastName}`)}</strong>
        <small>${escapeHtml(admin.email)}</small>
        <small class="contract-permit-admin-scope"><img src="assets/${scopeIcon}" alt="" />${escapeHtml(scopeLabel)}</small>
      </span>
    </article>
  `;
}

function contractPermitAdministratorsMarkup(contract) {
  const administrators = contract.permitAdministrators || [];
  const draft = contractPermitAdministratorDrafts.get(contract.recordId);
  const errors = contractPermitAdministratorErrorMap.get(contract.recordId) || {};
  const facilities = contractFacilities(contract);
  const products = contractProducts(contract);
  const scopeMarkup = draft
    ? contractAdministratorScopeMarkup(draft, 0, errors, facilities, products)
    : "";
  const draftCardMarkup = draft
    ? `
      <form id="contract-permit-admin-form" class="contract-permit-admin-form" novalidate>
        ${productAdministratorCardMarkup(draft, 0, errors, false, scopeMarkup)}
        <div class="contract-permit-admin-form-actions">
          <button class="outline-button" type="button" data-cancel-contract-admin>Cancel</button>
          <button class="contract-permit-admin-save" type="submit">Save permit administrator</button>
        </div>
      </form>
    `
    : "";

  return `
    <div class="contract-permit-admin-content">
      ${sectionDividerMarkup("PERMIT ADMINISTRATORS", {
        className: "section-divider--create",
        actionMarkup: draft
          ? ""
          : '<button class="facility-inline-action" type="button" data-add-contract-admin><img class="circle-plus-icon" src="assets/circle-plus(fa-regular).svg" alt="" />Add Permit Administrator</button>',
      })}
      ${
        administrators.length
          ? `<div class="contract-permit-admin-grid">${administrators.map((admin) => contractPermitAdministratorCardMarkup(admin, contract)).join("")}</div>`
          : draft
            ? ""
            : `
              <div class="contract-facility-empty contract-permit-admin-empty">
                <img class="contract-facility-empty-illustration" src="assets/no-results.svg" alt="" />
                <span><strong>No permit administrators yet</strong><small>Add a permit administrator to this contract.</small></span>
              </div>
            `
      }
      ${draftCardMarkup}
    </div>
  `;
}

function contractPermitAdministratorErrors(admin, facilities, products) {
  const errors = productAdministratorErrors({ administratorSetup: "default", administrators: [admin] });
  if (admin.scope === "facility" && facilities.length > 1 && !admin.facilityId) {
    errors["admin-0-facilityId"] = "Select a parking facility";
  }
  if (admin.scope === "product" && products.length > 1 && !admin.productId) {
    errors["admin-0-productId"] = "Select a product";
  }
  return errors;
}

function contractDetailMarkup(contract) {
  const details = contract.details;
  const activeTab = contractActiveTabs.get(contract.recordId) || "overview";
  const administratorsActive = activeTab === "permit-administrators";
  const feeTypeLabels = { none: "No fees", linear: "Linear fees", threshold: "Threshold fees" };
  const sharingTypeLabels = {
    none: "No sharing",
    flat: "Flat rate",
    percentage: "Percentage",
    combination: "Combination (Percentage + Flat rate)",
  };
  const historyRows = details.history
    .map(
      (item) => `
        <tr>
          <td>${escapeHtml(item.type)}</td>
          <td>${escapeHtml(item.date)}</td>
          <td>${escapeHtml(item.user)}</td>
        </tr>
      `,
    )
    .join("");

  return `
    ${headerMarkup()}
    <div class="contract-detail-toolbar">
      <div class="contract-detail-heading">
        <button class="back-button contract-back-button" type="button" aria-label="Back to contracts">
          <img src="assets/icon-back.svg" alt="" />
        </button>
        <div>
          <div class="contract-title-line">
            <h1>${escapeHtml(contract.name)} – #${escapeHtml(contract.number)}</h1>
            ${statusMarkup(contract.status)}
          </div>
          <div class="contract-breadcrumb"><a href="#/contracts">Contracts</a><span>/</span>${escapeHtml(contract.name)}</div>
        </div>
      </div>
      <button class="outline-button contract-history-button" type="button">
        <img src="assets/icon-history.svg" alt="" />
        <span>History</span>
      </button>
    </div>
    <nav class="contract-tabs" aria-label="Contract sections">
      <button class="contract-tab${administratorsActive ? "" : " is-active"}" type="button" data-contract-tab="overview"${administratorsActive ? "" : ' aria-current="page"'}>Overview</button>
      <button class="contract-tab" type="button" disabled>Facilities <span>${details.facilityCount ?? 6}</span></button>
      <button class="contract-tab" type="button" disabled>Zones <span>${details.zoneCount ?? 20}</span></button>
      <button class="contract-tab" type="button" disabled>Permissions <span>3</span></button>
      <button class="contract-tab" type="button" disabled>Options</button>
      <button class="contract-tab" type="button" disabled>TPools</button>
      <button class="contract-tab${administratorsActive ? " is-active" : ""}" type="button" data-contract-tab="permit-administrators"${administratorsActive ? ' aria-current="page"' : ""}>Permit administrators</button>
      <button class="contract-tab" type="button" disabled>Contacts</button>
      <button class="contract-tab" type="button" disabled>Physical permissions</button>
      <button class="contract-tab" type="button" disabled>Ruleset</button>
    </nav>
    <main class="detail-page contract-detail-page${administratorsActive ? " contract-administrators-page" : ""}">
      ${administratorsActive ? contractPermitAdministratorsMarkup(contract) : `
      <div class="detail-grid contract-detail-grid">
        <div class="contract-detail-column">
          <section class="detail-card">
            ${contractSectionHeading("General", "icon-contract-general.svg", "general")}
            <div class="detail-rows">
              ${contractDetailRow("Description", details.description, { description: true })}
              ${contractDetailRow("Contract validity", contract.startDate, { secondary: contract.endDate ? `→ ${contract.endDate}` : "→ No end date specified" })}
              ${contractDetailRow("Agreed parking spots", details.agreedSpots)}
            </div>
          </section>

          <section class="detail-card">
            ${contractSectionHeading("Companies & Contacts", "icon-contract-companies.svg", "companies")}
            <div class="detail-rows">
              ${contractDetailRow("Landlord account", details.landlordAccount)}
              ${contractDetailRow("Payment entity", details.paymentEntity)}
              ${contractDetailRow("Main contact person", details.mainContact)}
              ${contractDetailRow("Location responsible", details.locationResponsible)}
              ${contractDetailRow("Facility administrator", details.facilityAdministrator)}
              ${contractDetailRow("Recipient", details.recipient)}
            </div>
          </section>

          <section class="detail-card">
            ${contractSectionHeading("Control fee cancellation rules", "icon-contract-cancellation.svg", "cancellation")}
            <div class="detail-rows contract-info-rows">
              ${contractDetailRow("Cancellation permitted?", "", { valueMarkup: contractBooleanMarkup(details.cancellationPermitted) })}
              ${details.cancellationPermitted ? contractDetailRow("Who is eligible to cancel?", details.eligibleToCancel) : ""}
              ${details.cancellationPermitted ? contractDetailRow("Cancellation fee type", feeTypeLabels[details.feeType] || details.feeType) : ""}
              ${details.cancellationPermitted && details.feeType !== "none" ? contractDetailRow("Cancellation fee amount", details.cancellationFeeUnit === "fixed" ? details.cancellationFeeAmount : `${details.cancellationFeeAmount}%`) : ""}
              ${details.cancellationPermitted && details.feeType === "threshold" ? contractDetailRow("Threshold level (#)", details.thresholdLevelNumber, { info: true }) : ""}
              ${details.cancellationPermitted && details.feeType === "threshold" ? contractDetailRow("Threshold level (%)", `${details.thresholdLevelPercent}%`, { info: true }) : ""}
              ${details.cancellationPermitted && details.feeType === "threshold" ? contractDetailRow("Increased cancellation fee", details.increasedFee, { info: true }) : ""}
              ${details.cancellationPermitted && details.feeType === "threshold" ? contractDetailRow("Reset threshold period", details.resetThresholdPeriod, { info: true }) : ""}
              ${details.cancellationPermitted ? contractDetailRow("Cancellation notice period", `${details.cancellationNoticePeriod} days`, { info: true }) : ""}
            </div>
          </section>
        </div>

        <div class="contract-detail-column">
          <section class="detail-card">
            ${contractSectionHeading("Metadata", "icon-contract-metadata.svg")}
            <div class="detail-rows">
              ${contractDetailRow("Created on", details.createdOn)}
              ${detailRowMarkup("Last changed", `<span>${escapeHtml(details.lastChanged)}</span><span class="contract-version">VERSION ${escapeHtml(details.version)}</span>`, { className: "contract-detail-row" })}
              ${contractDetailRow("Contract issuer", details.issuer)}
            </div>
          </section>

          <section class="detail-card">
            ${contractSectionHeading("Enforcement overview", "icon-contract-enforcement.svg")}
            <div class="detail-rows">
              ${contractDetailRow("Subdistrict(s)", details.subdistrict, { secondary: `→ Enforcement manager: ${details.enforcementManager}` })}
              ${contractDetailRow("Access type(s)", details.accessTypes)}
            </div>
          </section>

          <section class="detail-card">
            ${contractSectionHeading("Revenue & Payments", "icon-contract-revenue.svg", "revenue")}
            <div class="detail-rows">
              ${contractDetailRow("Sharing type", sharingTypeLabels[details.sharingType] || details.sharingType)}
              ${["flat", "combination"].includes(details.sharingType) ? contractDetailRow("Fixed amount", `${details.fixedAmount} (${details.receivedPeriod})`) : ""}
              ${["percentage", "combination"].includes(details.sharingType) ? contractDetailRow("STP share", `${details.stpShare}%`) : ""}
              ${["percentage", "combination"].includes(details.sharingType) ? contractDetailRow("LTP share", `${details.ltpShare}%`) : ""}
              ${["percentage", "combination"].includes(details.sharingType) ? contractDetailRow("Control fee share", `${details.controlFeeShare}%`) : ""}
              ${contractDetailRow("Business Portal License", "", { valueMarkup: contractBooleanMarkup(details.businessPortalLicense) })}
              ${contractDetailRow("Administration fee", "", { valueMarkup: contractBooleanMarkup(details.administrationFee) })}
              ${contractDetailRow("Requires payment for physical permits?", "", { valueMarkup: contractBooleanMarkup(details.physicalPermitsEnabled), secondary: details.physicalPermitsEnabled ? `${details.physicalFreeCount} free permits  •  costs ${details.physicalCost} per (additional) permit` : "" })}
              ${contractDetailRow("Requires payment for physical guest permits?", "", { valueMarkup: contractBooleanMarkup(details.guestPermitsEnabled), secondary: details.guestPermitsEnabled ? `${details.guestFreeCount} free permits  •  costs ${details.guestCost} per (additional) guest permit` : "" })}
              ${contractDetailRow("Offset outstanding balance", "", { valueMarkup: contractBooleanMarkup(details.offsetOutstandingBalance) })}
              ${contractDetailRow("Sharing after reminder", "", { valueMarkup: contractBooleanMarkup(details.sharingAfterReminder) })}
            </div>
          </section>
        </div>
      </div>
      `}
    </main>
    <div id="contract-overlay-host"></div>
    <div class="contract-modal-layer" data-contract-history-modal hidden>
      <button class="contract-modal-backdrop" type="button" aria-label="Close contract history"></button>
      <section class="contract-modal contract-history-modal" role="dialog" aria-modal="true" aria-labelledby="contract-history-title">
        <header class="contract-modal-header">
          <h2 id="contract-history-title">Contract history</h2>
          <button class="panel-close contract-modal-close" type="button" aria-label="Close contract history">×</button>
        </header>
        <div class="contract-history-table-wrap">
          <table class="permit-table contract-history-table">
            <thead><tr><th>Type</th><th>Date</th><th>User</th></tr></thead>
            <tbody>${historyRows}</tbody>
          </table>
        </div>
      </section>
    </div>
    ${recentlyModifiedContractId === contract.recordId ? toastMarkup("Contract modified", `Successfully modified Contract ${contract.name}`) : ""}
  `;
}

function selectControlMarkup(controlMarkup) {
  return `<span class="select-wrap">${controlMarkup}<img src="assets/icon-dropdown.svg" alt="" /></span>`;
}

function contractEditorField(label, name, value, options = {}) {
  const type = options.type || "text";
  const valueAttribute = value === undefined ? "" : ` value="${escapeHtml(value)}"`;
  const placeholder = options.placeholder ? ` placeholder="${escapeHtml(options.placeholder)}"` : "";
  const required = options.required ? " required" : "";
  return `
    <div class="field-group${options.className ? ` ${options.className}` : ""}">
      <label for="contract-field-${name}">${escapeHtml(label)}</label>
      <input id="contract-field-${name}" class="form-control" name="${name}" type="${type}"${valueAttribute}${placeholder}${required} />
    </div>
  `;
}

function syncRadioCards(root) {
  root.querySelectorAll(".radio-card input[type=radio]").forEach((input) => {
    input.closest(".radio-card").classList.toggle("is-selected", input.checked);
  });
}

function contractRadioCard(name, value, title, description, checked) {
  return `
    <label class="radio-card contract-option${checked ? " is-selected" : ""}">
      <input type="radio" name="${name}" value="${value}"${checked ? " checked" : ""} />
      <span class="radio-indicator"></span>
      <span class="radio-copy"><strong>${escapeHtml(title)}</strong>${description ? `<small>${escapeHtml(description)}</small>` : ""}</span>
    </label>
  `;
}

function contractEditContent(contract, section) {
  const details = contract.details;

  if (section === "general") {
    return `
      ${sectionDividerMarkup("CONTRACT IDENTIFIER", { className: "section-divider--editor" })}
      <div class="contract-editor-number-group">
        <label for="contract-field-number">Contract number</label>
        <div class="contract-number-input"><span>#</span><input id="contract-field-number" name="number" value="${escapeHtml(contract.number)}" required /></div>
      </div>
      ${contractEditorField("Contract name", "name", contract.name, { required: true })}
      <div class="field-group">
        <label for="contract-field-description">Description (optional)</label>
        <textarea id="contract-field-description" class="form-control contract-editor-textarea" name="description">${escapeHtml(details.description)}</textarea>
      </div>
      ${sectionDividerMarkup("CONTRACT AGREEMENTS", { className: "section-divider--editor" })}
      <div class="contract-editor-grid">
        ${contractEditorField("Start date", "startDate", dateInputValue(contract.startDate), { type: "date", required: true })}
        ${contractEditorField("End date (optional)", "endDate", dateInputValue(contract.endDate), { type: "date" })}
      </div>
      <div class="contract-editor-number-group contract-editor-spots">
        <label for="contract-field-agreedSpots">Agreed amount of parking spots</label>
        <div class="contract-number-input"><input id="contract-field-agreedSpots" name="agreedSpots" type="number" min="0" value="${escapeHtml(details.agreedSpots)}" required /><span>spots</span></div>
      </div>
    `;
  }

  if (section === "cancellation") {
    return `
      ${sectionDividerMarkup("CANCELLATION RULES", { className: "section-divider--editor" })}
      <div class="contract-option-list" data-option-group>
        ${contractRadioCard("cancellationPermitted", "yes", "Cancellation permitted", "Permits within this contract can be cancelled", details.cancellationPermitted)}
        ${contractRadioCard("cancellationPermitted", "no", "No cancellation permitted", "Permits within this contract cannot be cancelled", !details.cancellationPermitted)}
      </div>
      <div class="field-group" data-cancellation-eligibility>
        <label for="contract-field-eligibleToCancel">Who is eligible to cancel?</label>
        <textarea id="contract-field-eligibleToCancel" class="form-control contract-editor-textarea contract-editor-textarea-short" name="eligibleToCancel" placeholder="E.g. *@cegeka.com, Jane Doe, ...">${escapeHtml(details.eligibleToCancel)}</textarea>
      </div>
      <div data-cancellation-fees>
        ${sectionDividerMarkup("CANCELLATION FEES", { className: "section-divider--editor" })}
        <div class="contract-option-list" data-option-group>
          ${contractRadioCard("feeType", "none", "No fees", "Cancellation can be done without administering fees", details.feeType === "none")}
          ${contractRadioCard("feeType", "linear", "Linear fees", "Fees stay the same, regardless of the cancellation amount", details.feeType === "linear")}
          ${contractRadioCard("feeType", "threshold", "Threshold fees", "Increased fees after a certain amount of cancellations", details.feeType === "threshold")}
        </div>
        <div class="contract-editor-fee-fields" data-linear-fields>
          ${contractEditorField("Cancellation fee amount", "cancellationFeeAmount", details.cancellationFeeAmount, { type: "number" })}
        </div>
        <div class="contract-editor-fee-fields" data-threshold-fields>
          ${contractEditorField("Threshold level (#)", "thresholdLevelNumber", details.thresholdLevelNumber, { type: "number" })}
          ${contractEditorField("Threshold level (%)", "thresholdLevelPercent", details.thresholdLevelPercent, { type: "number" })}
          ${contractEditorField("Increased cancellation fee", "increasedFee", details.increasedFee, { type: "number" })}
          <div class="field-group">
            <label for="contract-field-resetThresholdPeriod">Reset threshold period</label>
            ${selectControlMarkup(`
              <select id="contract-field-resetThresholdPeriod" class="form-control select-control" name="resetThresholdPeriod">
                ${["Monthly", "Quarterly", "Yearly"].map((period) => `<option${details.resetThresholdPeriod === period ? " selected" : ""}>${period}</option>`).join("")}
              </select>
            `)}
          </div>
        </div>
      </div>
      <div class="contract-notice-fields" data-cancellation-notice>
        ${sectionDividerMarkup("NOTICE PERIOD", { className: "section-divider--editor" })}
        ${contractEditorField("Cancellation notice", "cancellationNoticePeriod", details.cancellationNoticePeriod, { type: "number", placeholder: "E.g. '30'" })}
        <p class="contract-editor-help">The number of days' notice required before the cancellation becomes effective.</p>
      </div>
    `;
  }

  if (section === "revenue") {
    return `
      ${sectionDividerMarkup("REVENUE SHARING OPTIONS", { className: "section-divider--editor" })}
      <div class="contract-option-list" data-option-group>
        ${contractRadioCard("sharingType", "none", "No sharing", "No revenue sharing is done", details.sharingType === "none")}
        ${contractRadioCard("sharingType", "flat", "Flat rate", "Fixed amount regardless of turnover", details.sharingType === "flat")}
        ${contractRadioCard("sharingType", "percentage", "Percentage", "Get a percentage on LTP, STP and control fee shares", details.sharingType === "percentage")}
        ${contractRadioCard("sharingType", "combination", "Combination", "Percentage based pricing in combo with a flat rate", details.sharingType === "combination")}
      </div>
      <div class="contract-editor-grid" data-flat-fields>
        ${contractEditorField("Fixed amount", "fixedAmount", details.fixedAmount, { type: "number" })}
        <div class="field-group">
          <label for="contract-field-receivedPeriod">Received</label>
          ${selectControlMarkup(`
            <select id="contract-field-receivedPeriod" class="form-control select-control" name="receivedPeriod">
              ${["Monthly", "Quarterly", "Yearly"].map((period) => `<option${details.receivedPeriod === period ? " selected" : ""}>${period}</option>`).join("")}
            </select>
          `)}
        </div>
      </div>
      <div class="contract-editor-grid contract-editor-percentages" data-percentage-fields>
        ${contractEditorField("STP share (%)", "stpShare", details.stpShare, { type: "number" })}
        ${contractEditorField("LTP share (%)", "ltpShare", details.ltpShare, { type: "number" })}
        ${contractEditorField("Control fee share (%)", "controlFeeShare", details.controlFeeShare, { type: "number" })}
      </div>
      ${sectionDividerMarkup("ADDITIONAL PAYMENTS", { className: "section-divider--editor" })}
      <div class="contract-editor-checkboxes">
        <label><input type="checkbox" name="businessPortalLicense"${details.businessPortalLicense ? " checked" : ""} />Business Portal license</label>
        <label><input type="checkbox" name="administrationFee"${details.administrationFee ? " checked" : ""} />Administration fee</label>
      </div>
      <div class="contract-payment-card">
        <label class="contract-toggle-row"><input type="checkbox" name="physicalPermitsEnabled"${details.physicalPermitsEnabled ? " checked" : ""} /><span>Requires payment for physical permits</span></label>
        <div class="contract-editor-grid" data-physical-fields>
          ${contractEditorField("Number of free parking permits", "physicalFreeCount", details.physicalFreeCount, { type: "number" })}
          ${contractEditorField("Cost per (additional) physical permit", "physicalCost", details.physicalCost, { type: "number" })}
        </div>
      </div>
      <div class="contract-payment-card">
        <label class="contract-toggle-row"><input type="checkbox" name="guestPermitsEnabled"${details.guestPermitsEnabled ? " checked" : ""} /><span>Requires payment for physical guest permits</span></label>
        <div class="contract-editor-grid" data-guest-fields>
          ${contractEditorField("Number of free guest parking permits", "guestFreeCount", details.guestFreeCount, { type: "number" })}
          ${contractEditorField("Cost per (additional) physical guest permit", "guestCost", details.guestCost, { type: "number" })}
        </div>
      </div>
      ${sectionDividerMarkup("OUTSTANDING PAYMENTS", { className: "section-divider--editor" })}
      <div class="contract-payment-card">
        <label class="contract-toggle-row"><input type="checkbox" name="offsetOutstandingBalance"${details.offsetOutstandingBalance ? " checked" : ""} /><span>Offset outstanding balance</span></label>
      </div>
      <div class="contract-payment-card">
        <label class="contract-toggle-row"><input type="checkbox" name="sharingAfterReminder"${details.sharingAfterReminder ? " checked" : ""} /><span>Sharing after reminder</span></label>
      </div>
    `;
  }

  return `
    ${sectionDividerMarkup("LANDLORD ACCOUNT", { className: "section-divider--editor" })}
    <div class="field-group">
      <label for="contract-field-landlordAccount">Landlord account</label>
      ${selectControlMarkup(`
        <select id="contract-field-landlordAccount" class="form-control select-control" name="landlordAccount">
          <option>${escapeHtml(details.landlordAccount)}</option>
        </select>
      `)}
    </div>
    <div class="contract-company-information">
      <div class="contract-company-info-heading"><strong>Company information</strong><button class="contracts-edit-icon" type="button" aria-label="Edit company information">✎</button></div>
      <p>${escapeHtml(details.companyName)}<br />${escapeHtml(details.companyAddress)}<br />${escapeHtml(details.companyPostcode)}<br />${escapeHtml(details.companyVat)}</p>
      ${sectionDividerMarkup("Main contact person", { className: "section-divider--editor", showLine: false })}
      ${selectControlMarkup(`
        <select class="form-control select-control" name="mainContact" aria-label="Main contact person">
          <option>${escapeHtml(details.mainContact)}</option>
        </select>
      `)}
    </div>
    ${sectionDividerMarkup("PAYMENT ENTITY", { className: "section-divider--editor" })}
    <div class="contract-responsible-options" data-option-group>
      <label class="contract-responsible-option">
        <input type="radio" name="paymentResponsibility" value="landlord"${details.paymentResponsibility !== "external" ? " checked" : ""} />
        <span>Landlord account handles payment</span>
      </label>
      <label class="contract-responsible-option">
        <input type="radio" name="paymentResponsibility" value="external"${details.paymentResponsibility === "external" ? " checked" : ""} />
        <span>External party handles payment</span>
      </label>
    </div>
    <div class="field-group" data-external-payment>
      <label for="contract-field-paymentEntity">Payment entity</label>
      ${selectControlMarkup(`
        <select id="contract-field-paymentEntity" class="form-control select-control" name="paymentEntity" aria-label="Payment entity">
          <option value="${escapeHtml(details.paymentEntity)}">${escapeHtml(details.paymentEntity)}</option>
        </select>
      `)}
    </div>
    ${sectionDividerMarkup("LOCATION BOUND RESPONSIBLES", { className: "section-divider--editor" })}
    <div class="contract-responsible-options" data-option-group>
      <label class="contract-responsible-option">
        <input type="radio" name="locationResponsibility" value="landlord"${details.locationResponsibility !== "external" ? " checked" : ""} />
        <span>Landlord account handles the location</span>
      </label>
      <label class="contract-responsible-option">
        <input type="radio" name="locationResponsibility" value="external"${details.locationResponsibility === "external" ? " checked" : ""} />
        <span>External party is responsible</span>
      </label>
    </div>
    <div class="contract-company-information" data-external-responsible>
      <div class="contract-company-info-heading"><strong>Inspector</strong><button class="contracts-edit-icon" type="button" aria-label="Edit inspector">✎</button></div>
      ${selectControlMarkup(`
        <select class="form-control select-control" name="facilityAdministrator" aria-label="Inspector">
          <option>${escapeHtml(details.facilityAdministrator)}</option>
        </select>
      `)}
    </div>
    ${sectionDividerMarkup("RECIPIENT", { className: "section-divider--editor" })}
    <label class="contract-editor-checkbox"><input type="checkbox" name="recipientDiffers"${details.recipientDiffers ? " checked" : ""} />Recipient differs from landlord account</label>
    <div class="field-group" data-recipient-field>
      <label for="contract-field-recipient">Recipient</label>
      <input id="contract-field-recipient" class="form-control" name="recipient" value="${escapeHtml(details.recipient)}" />
    </div>
  `;
}

function contractEditPanelMarkup(contract, section) {
  const titles = {
    general: `General – ${contract.name}`,
    cancellation: `Control fee cancellation rules – ${contract.name}`,
    revenue: `Revenue & Payments – ${contract.name}`,
    companies: `Companies & Contacts – ${contract.name}`,
  };

  return slideOutPanelMarkup(titles[section], `<div class="contract-editor-content">${contractEditContent(contract, section)}</div>`, {
    componentClass: "contract-edit-component",
    formClass: "contract-edit-form",
    formId: "contract-edit-form",
    titleId: "contract-edit-title",
    section,
    visible: true,
  });
}

function applyChangesModalMarkup() {
  return `
    <div class="contract-modal-layer is-open" data-apply-changes-modal>
      <button class="contract-modal-backdrop" type="button" aria-label="Close apply changes dialog"></button>
      <form class="contract-modal apply-changes-modal" role="dialog" aria-modal="true" aria-labelledby="apply-changes-title">
        <header class="contract-modal-header">
          <h2 id="apply-changes-title">Where should these changes be applied?</h2>
          <button class="panel-close contract-modal-close" type="button" aria-label="Close apply changes dialog">×</button>
        </header>
        <div class="contract-modal-options" data-option-group>
          ${contractRadioCard("applyScope", "defaults", "Contract defaults only", "Apply changes solely for facilities following contract defaults.", true)}
          ${contractRadioCard("applyScope", "all-facilities", "Contract defaults including deviating facilities", "Update the contract defaults and apply these changes to ALL facilities within contract.", false)}
        </div>
        <footer class="contract-modal-footer">
          <button class="panel-cancel" type="button">Cancel</button>
          <button class="contract-apply-button" type="submit">Apply changes</button>
        </footer>
      </form>
    </div>
  `;
}

function issueMarkup() {
  return `
    ${headerMarkup()}
    <div class="detail-toolbar issue-toolbar">
      <div class="issue-toolbar-content">
        <button class="back-button" type="button" aria-label="Back to issued permits">
          <img src="assets/icon-issue-back.svg" alt="" />
        </button>
        <h1>Issue a permit</h1>
        <span class="toolbar-spacer" aria-hidden="true"></span>
      </div>
    </div>
    <main class="issue-main">
      <form id="issue-permit-form" class="issue-form">
        <section class="issue-section identifier-section" aria-labelledby="identifier-heading">
          ${sectionDividerMarkup("Identifier", { className: "section-divider--permit", headingTag: "h2", headingId: "identifier-heading", lineImage: "assets/issue-divider-identifier.svg" })}
          <div class="identifier-fields">
            <div class="field-group">
              <label for="number-plate">Number plate</label>
              <div class="plate-input-row">
                <button class="country-select" type="button" aria-label="Country: Denmark">
                  <span class="dk-flag issue-flag" style="--flag-mask: url('assets/flag-issue.svg'); --flag-cross-mask: url('assets/flag-cross-issue.svg')">
                    <span class="flag-cross-horizontal"></span>
                    <span class="flag-cross-vertical"></span>
                  </span>
                  <span>DK</span>
                  <img src="assets/icon-dropdown.svg" alt="" />
                </button>
                <input id="number-plate" class="form-control" name="plate" type="text" placeholder="E.g. 'AF54539'" minlength="2" maxlength="10" pattern="[A-Za-z0-9 -]{2,10}" autocomplete="off" required />
              </div>
              <p id="vehicle-information" class="field-help" hidden></p>
            </div>
            <div class="field-group">
              <label for="product">Product</label>
              <div class="product-picker">
                ${selectControlMarkup(`
                  <input id="product" class="form-control select-control product-trigger" name="product" type="text" placeholder="Select a product" autocomplete="off" readonly required aria-haspopup="listbox" aria-expanded="false" aria-controls="product-options" />
                `)}
                <div class="product-dropdown" hidden>
                  <label class="product-search">
                    <img src="assets/icon-search.svg" alt="" />
                    <input id="product-search" type="search" placeholder="Product name or ID" autocomplete="off" aria-label="Search products by name or ID" />
                  </label>
                  <div id="product-options" class="product-options" role="listbox" aria-label="Products">
                    ${products
                      .map(
                        (product) => `
                          <button class="product-option" type="button" role="option" aria-selected="false" data-product-id="${product.id}" data-product-name="${escapeHtml(product.name)}" data-supports-sms="${product.supportsSms}">
                            <span>${escapeHtml(product.name)}</span>
                            <span>#${product.id}</span>
                          </button>
                        `,
                      )
                      .join("")}
                  </div>
                  <p class="product-no-results" hidden>No results. Try a different product name or ID.</p>
                </div>
              </div>
            </div>
          </div>
        </section>

        <section class="issue-section" aria-labelledby="validity-heading">
          ${sectionDividerMarkup("Permit validity", { className: "section-divider--permit", headingTag: "h2", headingId: "validity-heading", lineImage: "assets/issue-divider-validity.svg" })}
          <div class="radio-card-row">
            <label class="radio-card is-selected">
              <input type="radio" name="validity" value="immediate" checked />
              <span class="radio-indicator"></span>
              <span class="radio-copy">
                <strong>Start immediately, no expiration</strong>
                <small>Valid from issuance indefinitely</small>
              </span>
            </label>
            <label class="radio-card">
              <input type="radio" name="validity" value="period" />
              <span class="radio-indicator"></span>
              <span class="radio-copy">
                <strong>Set a validity period</strong>
                <small>Specify the permit validity</small>
              </span>
            </label>
          </div>
          <div id="validity-period-fields" class="date-fields" hidden>
            <div class="field-group">
              <label for="validity-start">Validity start</label>
              <input id="validity-start" class="form-control" name="validityStart" type="date" />
            </div>
            <div class="field-group">
              <label for="validity-end">Validity end</label>
              <input id="validity-end" class="form-control" name="validityEnd" type="date" />
            </div>
          </div>
        </section>

        <section class="issue-section" aria-labelledby="confirmation-heading">
          ${sectionDividerMarkup("Confirmation", { className: "section-divider--permit", headingTag: "h2", headingId: "confirmation-heading", lineImage: "assets/issue-divider-confirmation.svg" })}
          <div class="confirmation-fields">
            <div class="field-group email-field">
              <label for="email-address">E-mail address</label>
              <input id="email-address" class="form-control" name="email" type="email" placeholder="E.g. 'john.doe@gmail.com'" autocomplete="email" required />
            </div>
            <div id="sms-phone-field" class="field-group phone-field" hidden>
              <label for="phone-number">Phone number</label>
              <input id="phone-number" class="form-control" name="phoneNumber" type="tel" placeholder="E.g. '+45 12 34 56 78'" autocomplete="tel" />
            </div>
          </div>
        </section>

        <section class="issue-section" aria-labelledby="user-information-heading">
          ${sectionDividerMarkup("User information", { className: "section-divider--permit", headingTag: "h2", headingId: "user-information-heading", lineImage: "assets/issue-divider-user.svg" })}
          <div class="field-group">
            <label for="permit-note">Note (optional)</label>
            <textarea id="permit-note" class="form-control note-control" name="note" placeholder="Enter a description"></textarea>
          </div>
        </section>
      </form>
    </main>
    <footer class="issue-footer">
      <button class="issue-submit" type="submit" form="issue-permit-form">Issue permit</button>
    </footer>
  `;
}

function detailFor(permit) {
  return {
    status: permit.status,
    validityStart: permit.validityStart,
    validityEnd: permit.validityEnd || "No expiry date",
    confirmation: confirmationLabel(permit),
    note: permit.note || "N/A",
    vehicle: vehicleLabel(permit.vehicle || lookupDmrVehicle(permit.plate)),
    createdOn: permit.createdOn || "—",
    lastChanged: permit.lastChanged || "—",
    issuer: permit.issuer || "—",
    emailConfirmation: "Download",
  };
}

function detailRowMarkup(label, content, options = {}) {
  const rowClass = options.className ? ` ${options.className}` : "";
  const valueClass = options.valueClassName ? ` ${options.valueClassName}` : "";
  return `
    <div class="detail-row${rowClass}">
      <span class="detail-label">${escapeHtml(label)}</span>
      <span class="detail-value${valueClass}">${content}</span>
      <img class="row-divider" src="assets/row-divider.svg" alt="" />
    </div>
  `;
}

function detailRow(label, value, options = {}) {
  const content = options.plate
    ? `${plateMarkup(options.plate)}<span class="vehicle-caption">${escapeHtml(value)}</span>`
    : options.action
      ? `<span>${escapeHtml(value)}</span><button class="text-action" type="button"><img src="assets/icon-resend.svg" alt="" />Resend</button>`
      : options.link
        ? `<a class="detail-link" href="#/permits">${escapeHtml(value)}</a>`
        : `<span>${escapeHtml(value)}</span>`;

  return detailRowMarkup(label, content, { className: options.plate ? "plate-detail-row" : "" });
}

function metadataRow(label, value, link = false) {
  const content = link
    ? `<a class="detail-link" href="#/permits">${escapeHtml(value)}</a>`
    : `<span>${escapeHtml(value)}</span>`;

  return detailRowMarkup(label, content);
}

function dateInputValue(value) {
  const match = String(value || "").match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
  return match ? `${match[3]}-${match[2]}-${match[1]}` : "";
}

function todayInputValue() {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
}

function slideOutPanelMarkup(title, content, options = {}) {
  const componentClass = ["slide-panel-component", options.componentClass].filter(Boolean).join(" ");
  const formClass = ["slide-panel-form", options.formClass].filter(Boolean).join(" ");
  const formId = options.formId || "edit-permit-form";
  const titleId = options.titleId || "edit-panel-title";
  const sectionAttribute = options.section ? ` data-section="${escapeHtml(options.section)}"` : "";
  const hiddenAttribute = options.visible ? "" : " hidden";
  const noValidateAttribute = options.noValidate ? " novalidate" : "";

  return `
    <div class="${componentClass}"${hiddenAttribute}>
      <div class="panel-backdrop" aria-hidden="true"></div>
      <aside class="slide-panel" role="dialog" aria-modal="true" aria-labelledby="${titleId}">
        <header class="slide-panel-header">
          <h2 id="${titleId}">${escapeHtml(title)}</h2>
          <button class="panel-close" type="button" aria-label="Close edit panel">×</button>
        </header>
        <form id="${formId}" class="${formClass}"${sectionAttribute}${noValidateAttribute}>
          <div class="slide-panel-content">${content}</div>
          <footer class="slide-panel-footer">
            <button class="panel-cancel" type="button">Cancel</button>
            <button class="panel-save" type="submit">Save</button>
          </footer>
        </form>
      </aside>
    </div>
  `;
}

function editPermitContent(permit, detail) {
  const legacyConfirmation = permit.confirmation || "";
  const emailAddress = permit.email || (legacyConfirmation.includes("@") ? legacyConfirmation : "");
  const phoneConfirmation =
    permit.phoneNumber || (legacyConfirmation && !legacyConfirmation.includes("@") ? legacyConfirmation : "");
  const validityStart = dateInputValue(permit.validityStart);
  const validityStartEditable = validityStart > todayInputValue();

  return `
    <section class="issue-section identifier-section" aria-labelledby="edit-identifier-heading">
      ${sectionDividerMarkup("Identifier", { className: "section-divider--permit", headingTag: "h2", headingId: "edit-identifier-heading", lineImage: "assets/issue-divider-identifier.svg" })}
      <div class="identifier-fields">
        <div class="field-group">
          <label for="edit-number-plate">Number plate</label>
          <div class="plate-input-row">
            <button class="country-select" type="button" aria-label="Country: Denmark">
              <span class="dk-flag issue-flag" style="--flag-mask: url('assets/flag-issue.svg'); --flag-cross-mask: url('assets/flag-cross-issue.svg')">
                <span class="flag-cross-horizontal"></span>
                <span class="flag-cross-vertical"></span>
              </span>
              <span>DK</span>
              <img src="assets/icon-dropdown.svg" alt="" />
            </button>
            <input id="edit-number-plate" class="form-control" name="plate" type="text" value="${escapeHtml(permit.plate)}" minlength="2" maxlength="10" pattern="[A-Za-z0-9 -]{2,10}" autocomplete="off" required />
          </div>
          <p class="field-help">${escapeHtml(detail.vehicle)}</p>
        </div>
        <div class="field-group">
          <label for="edit-product">Product</label>
          ${selectControlMarkup(`
            <select id="edit-product" class="form-control select-control" disabled>
              <option selected>${escapeHtml(permit.product)}</option>
            </select>
          `)}
        </div>
      </div>
    </section>

    <section class="issue-section" aria-labelledby="edit-validity-heading">
      ${sectionDividerMarkup("Permit validity", { className: "section-divider--permit", headingTag: "h2", headingId: "edit-validity-heading", lineImage: "assets/issue-divider-validity.svg" })}
      <div class="edit-validity-fields">
        <div class="field-group">
          <label for="edit-validity-start">Validity start</label>
          <input id="edit-validity-start" class="form-control" name="validityStart" type="date" value="${validityStart}" ${validityStartEditable ? "required" : "disabled"} />
        </div>
        <div class="field-group">
          <label for="edit-validity-end">Validity end (optional)</label>
          <input id="edit-validity-end" class="form-control" name="validityEnd" type="date" value="${dateInputValue(permit.validityEnd)}" />
        </div>
      </div>
    </section>

    <section class="issue-section" aria-labelledby="edit-confirmation-heading">
      ${sectionDividerMarkup("Confirmation", { className: "section-divider--permit", headingTag: "h2", headingId: "edit-confirmation-heading", lineImage: "assets/issue-divider-confirmation.svg" })}
      <div class="confirmation-fields panel-confirmation-fields">
        <div class="field-group panel-confirmation-field">
          <label for="edit-email-address">E-mail address</label>
          <input id="edit-email-address" class="form-control" name="email" type="email" value="${escapeHtml(emailAddress)}" placeholder="E.g. 'john.doe@gmail.com'" autocomplete="email" required />
        </div>
        ${
          permit.supportsSms
            ? `
              <div class="field-group panel-confirmation-field">
                <label for="edit-phone-number">Phone number</label>
                <input id="edit-phone-number" class="form-control" name="phoneNumber" type="tel" value="${escapeHtml(phoneConfirmation)}" placeholder="E.g. '+45 12 34 56 78'" autocomplete="tel" />
              </div>
            `
            : ""
        }
      </div>
    </section>

    <section class="issue-section" aria-labelledby="edit-user-information-heading">
      ${sectionDividerMarkup("User information", { className: "section-divider--permit", headingTag: "h2", headingId: "edit-user-information-heading", lineImage: "assets/issue-divider-user.svg" })}
      <div class="field-group">
        <label for="edit-permit-note">Note (optional)</label>
        <textarea id="edit-permit-note" class="form-control note-control" name="note" placeholder="Enter a description">${escapeHtml(permit.note || "")}</textarea>
      </div>
    </section>
  `;
}

function detailMarkup(permit) {
  const detail = detailFor(permit);

  return `
    ${headerMarkup()}
    <div class="detail-toolbar">
      <div class="toolbar-content">
        <div class="permit-title">
          <button class="back-button" type="button" aria-label="Back to issued permits">
            <img src="assets/icon-back.svg" alt="" />
          </button>
          <h1>Permit #${escapeHtml(permit.id)}</h1>
          ${statusMarkup(detail.status)}
        </div>
        <button class="outline-button history-button" type="button">
          <img src="assets/icon-history.svg" alt="" />
          <span>History</span>
        </button>
      </div>
    </div>
    <main class="detail-page">
      <div class="detail-grid">
        <section class="detail-card permit-information" aria-labelledby="permit-information-title">
          ${detailCardHeading("Permit information", "icon-sliders.svg", '<button class="outline-button edit-button" type="button">Edit</button>', "permit-information-title")}
          <div class="detail-rows">
            ${detailRow("Permit ID", `#${permit.id}`)}
            ${detailRow("Number plate", detail.vehicle, { plate: permit.plate })}
            ${detailRow("Product", permit.product, { link: true })}
            ${detailRow("Validity start", detail.validityStart)}
            ${detailRow("Validity end", detail.validityEnd)}
            ${detailRow("Confirmation", detail.confirmation, { action: true })}
            ${detailRow("Note", detail.note)}
          </div>
        </section>
        <section class="detail-card metadata-card" aria-labelledby="metadata-title">
          ${detailCardHeading("Metadata", "icon-location.svg", "", "metadata-title")}
          <div class="detail-rows">
            ${metadataRow("Created on", detail.createdOn)}
            ${metadataRow("Last changed", detail.lastChanged)}
            ${metadataRow("Permit issuer", detail.issuer, true)}
            ${metadataRow("Email confirmation", detail.emailConfirmation, true)}
          </div>
        </section>
      </div>
    </main>
    <section class="related-section" aria-label="Related permit information">
      <div class="tabs" role="tablist" aria-label="Permit details">
        <button class="tab-button" type="button" role="tab" aria-selected="false" data-tab="Contracts">Contracts</button>
        <button class="tab-button active" type="button" role="tab" aria-selected="true" data-tab="Zones">Zones</button>
        <button class="tab-button" type="button" role="tab" aria-selected="false" data-tab="Permit administrator(s)">Permit administrator(s)</button>
      </div>
      <div class="tab-content" role="tabpanel" aria-label="Zones"></div>
    </section>
    ${recentlyModifiedPermitId === permit.id ? toastMarkup("Permit modified", `Successfully modified Permit #${permit.id}`) : ""}
    ${slideOutPanelMarkup(`Edit permit #${permit.id}`, editPermitContent(permit, detail))}
  `;
}

function selectedPermitId() {
  const match = window.location.hash.match(/^#\/permits\/(\d+)$/);
  return match?.[1] ?? null;
}

function selectedContractId() {
  const match = window.location.hash.match(/^#\/contracts\/(\d+)$/);
  return match?.[1] ?? null;
}

function bindToast(toast = document.querySelector(".success-toast")) {
  if (!toast) return;

  let hideTimer;
  const hideToast = () => {
    if (toast.classList.contains("is-hiding")) return;
    window.clearTimeout(hideTimer);
    toast.classList.add("is-hiding");
    window.setTimeout(() => toast.remove(), 300);
  };

  toast.querySelector(".toast-dismiss").addEventListener("click", hideToast);
  hideTimer = window.setTimeout(hideToast, TOAST_DURATION_MS);
}

function bindContractsOverview() {
  const search = document.querySelector("#contract-search");
  const body = document.querySelector("#contracts-table-body");
  const noResults = document.querySelector(".contracts-no-results");
  const addContract = document.querySelector(".contracts-main .add-button");

  function renderContracts() {
    const query = search.value.trim().toLowerCase();
    const filteredContracts = contracts.filter((contract) =>
      `${contract.name} ${contract.number}`.toLowerCase().includes(query),
    );
    body.innerHTML = filteredContracts.map(contractRowMarkup).join("");
    noResults.hidden = filteredContracts.length > 0;
  }

  function openContract(row) {
    contractActiveTabs.set(row.dataset.contractId, "overview");
    window.location.hash = `/contracts/${row.dataset.contractId}`;
  }

  body.addEventListener("click", (event) => {
    const row = event.target.closest(".contract-row");
    if (row) openContract(row);
  });

  body.addEventListener("keydown", (event) => {
    const row = event.target.closest(".contract-row");
    if (row && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      openContract(row);
    }
  });

  search.addEventListener("input", renderContracts);
  addContract.addEventListener("click", () => {
    contractCreationDraft = emptyContractDraft();
    window.location.hash = "/contracts/new";
  });
  renderContracts();
  bindToast();
  search.focus({ preventScroll: true });
  recentlyCreatedContractId = null;
}

function bindContractCreation(step) {
  const backButton = document.querySelector(".contract-create-back");
  backButton.addEventListener("click", () => {
    if (step === 1) contractCreationDraft = null;
    window.location.hash = ["/contracts", "/contracts/new", "/contracts/new/facilities", "/contracts/new/policy"][step - 1];
  });

  if (step === 3) {
    bindPolicyMapping();
    return;
  }

  if (step === 4) {
    bindCancellationRules();
    return;
  }

  if (step === 2) {
    const search = document.querySelector("#contract-facility-search");
    const resultCount = document.querySelector("#contract-facility-result-count");
    const resultContainer = document.querySelector("#contract-facility-results");
    const mapPane = document.querySelector("#contract-facility-map-pane");
    const createButton = document.querySelector(".contract-create-facility");
    const facilityPanel = document.querySelector(".contract-facility-create-component");
    const facilityForm = facilityPanel.querySelector(".contract-facility-create-form");
    const zonePanel = document.querySelector(".contract-facility-zone-component");
    const zoneForm = zonePanel.querySelector(".contract-facility-zone-form");
    const zoneDeleteModal = document.querySelector("[data-zone-delete-modal]");
    let editingZoneIndex = null;
    let pendingZoneRemovalIndex = null;
    let activeZoneDeleteButton = null;
    let contactValidationAttempted = false;
    let ownerLandlordValidationAttempted = false;
    facilityPanel.querySelector(".panel-save").textContent = "Create and map Facility";
    zonePanel.querySelector(".panel-save").textContent = "Create Zone";

    const facilities = () => [
      ...facilityFixtures.map((facility) => {
        const mapped = contractCreationDraft.mappedFacilities.find((item) => item.id === facility.id);
        return mapped || copyFacilityRecord(facility);
      }),
      ...contractCreationDraft.createdFacilities,
    ];

    const refreshCreationScreen = () => {
      app.innerHTML = contractCreationMarkup(2);
      bindContractCreation(2);
    };

    const renderSearchResults = () => {
      const query = search.value.trim().toLowerCase();
      const matches = query
        ? facilities().filter((facility) =>
            `${facility.name} ${facility.number} ${facility.address}`.toLowerCase().includes(query),
          )
        : [];
      resultCount.textContent = String(matches.length);
      if (!matches.length) {
        resultContainer.innerHTML = `
          <div class="contract-facility-empty">
            <img class="contract-facility-empty-illustration" src="assets/no-results.svg" alt="" />
            <span><strong>No results</strong><small>${query ? "Try a different search query." : "Enter a search query to get results."}</small></span>
          </div>
        `;
        return;
      }

      resultContainer.innerHTML = matches
        .map((facility) =>
          facilitySearchResultMarkup(
            facility,
            search.value,
            contractCreationDraft.mappedFacilities.some((mapped) => mapped.id === facility.id),
          ),
        )
        .join("");
      resultContainer.querySelectorAll("[data-facility-id]").forEach((button) => {
        button.addEventListener("click", () => {
          const facility = facilities().find((item) => item.id === button.dataset.facilityId);
          if (!facility || contractCreationDraft.mappedFacilities.some((item) => item.id === facility.id)) return;
          contractCreationDraft.mappedFacilities.push({
            ...facility,
            zones: facility.zones.map((zone) => ({
              ...zone,
              selected: !zone.mappedTo,
            })),
          });
          refreshCreationScreen();
        });
      });
    };

    const dismissFacilityPanel = () => {
      facilityPanel.classList.remove("is-open");
      facilityPanel.hidden = true;
      document.body.classList.remove("panel-open");
      createButton.focus();
    };
    const dismissZonePanel = () => {
      zonePanel.classList.remove("is-open");
      zonePanel.hidden = true;
      editingZoneIndex = null;
      setZonePanelMode(false);
      facilityPanel.querySelector("[data-create-zone]").focus();
    };
    const closeContactRoleMenus = () => {
      facilityPanel.querySelectorAll(".facility-contact-role-menu:not([hidden])").forEach((menu) => {
        menu.hidden = true;
        menu.closest(".facility-contact-role").querySelector("[data-toggle-contact-roles]").setAttribute("aria-expanded", "false");
      });
    };
    const updateOwnerLandlordError = () => {
      contractCreationDraft.ownerLandlordError =
        ownerLandlordValidationAttempted &&
        !contractCreationDraft.editingFacilityId &&
        !hasOwnerLandlordContact();
      const error = facilityPanel.querySelector("[data-owner-landlord-error]");
      if (error) error.hidden = !contractCreationDraft.ownerLandlordError;
    };
    const updateFacilityIndicators = () => {
      const zoneDot = facilityPanel.querySelector('[data-facility-tab="zones"] .facility-tab-dot');
      const contactDot = facilityPanel.querySelector('[data-facility-tab="contacts"] .facility-tab-dot');
      const hasEmptyRole = contractCreationDraft.facilityContacts.some((contact) => !contact.roles?.length);
      zoneDot.hidden = contractCreationDraft.createdZones.length > 0;
      contactDot.hidden =
        Boolean(contractCreationDraft.editingFacilityId) ||
        (hasOwnerLandlordContact() && !hasEmptyRole);
    };
    const selectFacilityTab = (tab) => {
      contractCreationDraft.facilityTab = tab;
      facilityPanel.querySelectorAll("[data-facility-tab]").forEach((button) => {
        const selected = button.dataset.facilityTab === tab;
        button.classList.toggle("is-active", selected);
        button.setAttribute("aria-selected", String(selected));
      });
      facilityPanel.querySelectorAll("[data-facility-tab-panel]").forEach((panel) => {
        panel.hidden = panel.dataset.facilityTabPanel !== tab;
      });
    };
    const renderContacts = () => {
      updateOwnerLandlordError();
      facilityPanel.querySelector('[data-facility-tab-panel="contacts"]').innerHTML = facilityContactsContentMarkup();
      updateFacilityIndicators();
    };
    const renderZones = () => {
      facilityPanel.querySelector('[data-facility-tab-panel="zones"]').innerHTML = facilityZonesContentMarkup();
      updateFacilityIndicators();
    };
    const showFacilityPanel = () => {
      facilityPanel.hidden = false;
      document.body.classList.add("panel-open");
      requestAnimationFrame(() => facilityPanel.classList.add("is-open"));
      facilityPanel.querySelector(".panel-close").focus();
    };
    const nextZoneNumber = () => `${contractCreationDraft.number}_${contractCreationDraft.createdZones.length + 1}`;
    const setZonePanelMode = (editing) => {
      zonePanel.querySelector(".slide-panel-header h2").textContent = editing ? "Edit Zone" : "Create Zone";
      zonePanel.querySelector(".panel-save").textContent = editing ? "Save changes" : "Create Zone";
    };
    const resetZoneEditor = () => {
      editingZoneIndex = null;
      zoneForm.reset();
      zoneForm.elements.namedItem("zoneNumber").readOnly = false;
      zoneForm.elements.namedItem("zoneNumber").value = nextZoneNumber();
      setZonePanelMode(false);
    };
    const showZonePanel = () => {
      zonePanel.hidden = false;
      document.body.classList.add("panel-open");
      requestAnimationFrame(() => zonePanel.classList.add("is-open"));
      zonePanel.querySelector(".panel-close").focus();
    };
    const openZoneEditor = (index) => {
      const zone = contractCreationDraft.createdZones[index];
      if (!zone) return;
      editingZoneIndex = index;
      zoneForm.reset();
      zoneForm.elements.namedItem("zoneNumber").value = zone.number;
      zoneForm.elements.namedItem("zoneNumber").readOnly = true;
      zoneForm.elements.namedItem("zoneName").value = zone.name;
      zoneForm.elements.namedItem("zoneCommercialName").value = zone.commercialName || "";
      zoneForm.elements.namedItem("zoneDescription").value = zone.description || "";
      zoneForm.elements.namedItem("zoneAccessType").value = zone.accessType || "Non-barrier access";
      if (Array.isArray(zone.enforcementMethods)) {
        ["zoneDigitalPermit", "zonePayment", "zonePhysicalPermit", "zoneParkingDisc", "zoneParkingBays", "zoneConfinedAreas"]
          .forEach((method) => {
            zoneForm.elements.namedItem(method).checked = zone.enforcementMethods.includes(method.replace(/^zone/, ""));
          });
      }
      setZonePanelMode(true);
      showZonePanel();
    };
    const closeZoneDeleteModal = (focusTarget = activeZoneDeleteButton) => {
      zoneDeleteModal.hidden = true;
      pendingZoneRemovalIndex = null;
      activeZoneDeleteButton = null;
      if (focusTarget?.isConnected) focusTarget.focus();
    };
    const removeZoneAt = (index) => {
      contractCreationDraft.createdZones.splice(index, 1);
      renderZones();
    };
    const syncFacilityPanel = () => {
      const details = contractCreationDraft.facilityDetails;
      for (const [field, value] of Object.entries({
        facilityNumber: details.number,
        facilityName: details.name,
        facilityAddress: details.address,
        facilityZip: details.zip,
        facilityCity: details.city,
      })) {
        facilityForm.elements.namedItem(field).value = value;
      }
      facilityForm.elements.namedItem("facilitySubdistrict").value = details.subdistrict;
      facilityForm.elements.namedItem("privateSharedRoad").checked = details.privateSharedRoad;
      facilityPanel.querySelector("[data-facility-manager]").hidden = !details.subdistrict;
      zoneForm.reset();
      zoneForm.elements.namedItem("zoneNumber").value = nextZoneNumber();
      renderZones();
      renderContacts();
      selectFacilityTab(contractCreationDraft.facilityTab);
    };
    const setFacilityPanelMode = (editing) => {
      facilityPanel.querySelector(".slide-panel-header h2").textContent = editing ? "Edit Facility" : "Create Facility";
      facilityPanel.querySelector(".panel-save").textContent = editing ? "Save changes" : "Create and map Facility";
    };

    document.querySelector("[data-next-policy]").addEventListener("click", () => {
      if (!contractCreationDraft.mappedFacilities.length) return;
      window.location.hash = "/contracts/new/policy";
    });
    createButton.addEventListener("click", () => {
      if (contractCreationDraft.editingFacilityId) {
        contractCreationDraft.editingFacilityId = null;
        contractCreationDraft.facilityDetails = {
          number: "",
          name: "",
          address: "",
          zip: "",
          city: "",
          subdistrict: "",
          privateSharedRoad: false,
        };
        contractCreationDraft.createdZones = [];
        contractCreationDraft.facilityContacts = [];
        contractCreationDraft.ownerLandlordError = false;
        contactValidationAttempted = false;
        ownerLandlordValidationAttempted = false;
        contractCreationDraft.facilityTab = "general";
        syncFacilityPanel();
      }
      setFacilityPanelMode(false);
      showFacilityPanel();
    });
    mapPane.addEventListener("click", (event) => {
      const button = event.target.closest("button");
      if (!button) return;
      const editId = button.dataset.editMappedFacility;
      if (editId !== undefined) {
        const facility = contractCreationDraft.mappedFacilities.find((item) => item.id === editId);
        if (!facility) return;
        contactValidationAttempted = false;
        ownerLandlordValidationAttempted = false;
        contractCreationDraft.ownerLandlordError = false;
        contractCreationDraft.editingFacilityId = editId;
        contractCreationDraft.facilityDetails = { ...facility.details };
        contractCreationDraft.createdZones = facility.zones.map((zone) => ({ ...zone }));
        contractCreationDraft.facilityContacts = facility.contacts.map(({ role, ...contact }) => ({
          ...contact,
          selected: Boolean(contact.name.trim()),
          roleError: false,
          roles: Array.isArray(contact.roles)
            ? [...contact.roles]
            : facilityContactRoleOptions.includes(role)
              ? [role]
              : [],
        }));
        contractCreationDraft.facilityTab = "general";
        setFacilityPanelMode(true);
        syncFacilityPanel();
        showFacilityPanel();
        return;
      }
      const removeId = button.dataset.moveBackFacility;
      if (removeId !== undefined) {
        contractCreationDraft.mappedFacilities = contractCreationDraft.mappedFacilities.filter(
          (facility) => facility.id !== removeId,
        );
        refreshCreationScreen();
      }
    });
    mapPane.addEventListener("change", (event) => {
      const checkbox = event.target;
      if (!checkbox.matches("[data-mapped-zone]")) return;
      const facility = contractCreationDraft.mappedFacilities.find((item) => item.id === checkbox.dataset.facilityId);
      const zone = facility?.zones.find((item) => (item.id || item.number) === checkbox.dataset.mappedZone);
      if (!zone || zone.mappedTo) return;
      zone.selected = checkbox.checked;
    });
    facilityPanel.querySelector(".panel-close").addEventListener("click", dismissFacilityPanel);
    facilityPanel.querySelector(".panel-cancel").addEventListener("click", dismissFacilityPanel);
    facilityPanel.querySelector(".panel-backdrop").addEventListener("click", dismissFacilityPanel);
    facilityPanel.addEventListener("keydown", (event) => {
      if (event.key !== "Escape") return;
      const openRoleMenu = facilityPanel.querySelector(".facility-contact-role-menu:not([hidden])");
      if (openRoleMenu) {
        event.preventDefault();
        event.stopPropagation();
        closeContactRoleMenus();
        openRoleMenu.closest(".facility-contact-role").querySelector("[data-toggle-contact-roles]").focus();
        return;
      }
      dismissFacilityPanel();
    });
    facilityPanel.addEventListener("click", (event) => {
      const target = event.target.closest("button");
      if (!target) {
        if (!event.target.closest(".facility-contact-role")) closeContactRoleMenus();
        return;
      }
      if (target.matches("[data-facility-tab]")) {
        closeContactRoleMenus();
        selectFacilityTab(target.dataset.facilityTab);
        return;
      }
      if (target.matches("[data-create-zone]")) {
        resetZoneEditor();
        showZonePanel();
        return;
      }
      const editZoneIndex = target.dataset.editZone;
      if (editZoneIndex !== undefined) {
        openZoneEditor(Number(editZoneIndex));
        return;
      }
      const removeZoneIndex = target.dataset.removeZone;
      if (removeZoneIndex !== undefined) {
        const index = Number(removeZoneIndex);
        const zone = contractCreationDraft.createdZones[index];
        if (!zone) return;
        if (!contractCreationDraft.editingFacilityId || !zone.mappedTo) {
          removeZoneAt(index);
          return;
        }
        const contract = zoneContractDetails(zone);
        pendingZoneRemovalIndex = index;
        activeZoneDeleteButton = target;
        zoneDeleteModal.querySelector("#facility-zone-delete-message").textContent =
          `Do you really want to remove this zone? It's used in ${contract.name}${contract.id ? ` – #${contract.id}` : ""}.`;
        zoneDeleteModal.hidden = false;
        zoneDeleteModal.querySelector(".panel-cancel").focus();
        return;
      }
      if (target.matches("[data-toggle-contact-roles]")) {
        const roleMenu = target.closest(".facility-contact-role").querySelector(".facility-contact-role-menu");
        const shouldOpen = roleMenu.hidden;
        closeContactRoleMenus();
        roleMenu.hidden = !shouldOpen;
        target.setAttribute("aria-expanded", String(shouldOpen));
        return;
      }
      if (!target.closest(".facility-contact-role")) closeContactRoleMenus();
      if (target.matches("[data-add-facility-contact]")) {
        contractCreationDraft.facilityContacts.push({
          name: "",
          email: "",
          phone: "",
          roles: [],
          roleError: contactValidationAttempted,
          note: "",
          noteOpen: false,
          selected: false,
        });
        renderContacts();
        facilityPanel.querySelector(`[data-contact-field="name"][data-contact-index="${contractCreationDraft.facilityContacts.length - 1}"]`).focus();
        return;
      }
      const removeContactIndex = target.dataset.removeContact;
      if (removeContactIndex !== undefined) {
        contractCreationDraft.facilityContacts.splice(Number(removeContactIndex), 1);
        renderContacts();
        return;
      }
      const noteIndex = target.dataset.toggleContactNote;
      if (noteIndex !== undefined) {
        const contact = contractCreationDraft.facilityContacts[Number(noteIndex)];
        contact.noteOpen = !contact.noteOpen;
        renderContacts();
        return;
      }
      const suggestionIndex = target.dataset.contactSuggestion;
      if (suggestionIndex !== undefined) {
        const contactIndex = Number(target.dataset.contactIndex);
        const contact = contractCreationDraft.facilityContacts[contactIndex];
        if (suggestionIndex === "new") {
          target.closest(".facility-contact-suggestions").hidden = true;
          facilityPanel.querySelector(`[data-contact-field="email"][data-contact-index="${contactIndex}"]`).focus();
          return;
        }
        const person = knownFacilityContacts[Number(suggestionIndex)];
        contact.name = person.name;
        contact.email = person.email;
        contact.phone = person.phone;
        contact.initials = person.initials;
        contact.selected = true;
        renderContacts();
        return;
      }
    });
    facilityPanel.addEventListener("input", (event) => {
      const target = event.target;
      if (target.name && target.name.startsWith("facility")) {
        const detailKey = {
          facilityNumber: "number",
          facilityName: "name",
          facilityAddress: "address",
          facilityZip: "zip",
          facilityCity: "city",
        }[target.name];
        if (detailKey) contractCreationDraft.facilityDetails[detailKey] = target.value;
      }
      const contactIndex = target.dataset.contactIndex;
      const contactField = target.dataset.contactField;
      if (contactIndex === undefined || !contactField) return;
      const contact = contractCreationDraft.facilityContacts[Number(contactIndex)];
      contact[contactField] = target.value;
      updateOwnerLandlordError();
      updateFacilityIndicators();
      if (contactField !== "name") return;
      const suggestions = facilityPanel.querySelector(`[data-contact-suggestions="${contactIndex}"]`);
      const query = target.value.trim().toLowerCase();
      if (!query) {
        suggestions.hidden = true;
        suggestions.innerHTML = "";
        return;
      }
      const matches = knownFacilityContacts
        .map((person, index) => ({ person, index }))
        .filter(({ person }) => person.name.toLowerCase().includes(query));
      suggestions.innerHTML = `
        ${matches.map(({ person, index }) => `<button type="button" data-contact-suggestion="${index}" data-contact-index="${contactIndex}"><strong>${escapeHtml(person.name)}</strong><small>${escapeHtml([person.email, person.phone].filter(Boolean).join(" · "))}</small></button>`).join("")}
        <button type="button" data-contact-suggestion="new" data-contact-index="${contactIndex}"><strong>Add new contact</strong><small>Use the contact details entered here</small></button>
      `;
      suggestions.hidden = false;
    });
    facilityPanel.addEventListener("change", (event) => {
      const target = event.target;
      if (target.name === "facilitySubdistrict") {
        contractCreationDraft.facilityDetails.subdistrict = target.value;
        facilityPanel.querySelector("[data-facility-manager]").hidden = !target.value;
      } else if (target.name === "privateSharedRoad") {
        contractCreationDraft.facilityDetails.privateSharedRoad = target.checked;
      }
      if (target.matches("[data-contact-role-option]")) {
        const contact = contractCreationDraft.facilityContacts[Number(target.dataset.contactIndex)];
        const selectedRoles = new Set(contact.roles || []);
        if (target.checked) selectedRoles.add(target.value);
        else selectedRoles.delete(target.value);
        contact.roles = facilityContactRoleOptions.filter((role) => selectedRoles.has(role));
        contact.roleError = contactValidationAttempted && contact.roles.length === 0;
        const rolePicker = target.closest(".facility-contact-role");
        rolePicker.classList.toggle("has-error", contact.roleError);
        rolePicker.querySelector("[data-toggle-contact-roles]").setAttribute("aria-invalid", String(contact.roleError));
        rolePicker.querySelector("[data-contact-role-error]").hidden = !contact.roleError;
        const summary = target.closest(".facility-contact-role").querySelector("[data-contact-role-summary]");
        summary.textContent = contact.roles.length ? contact.roles.join(", ") : "Select role(s)";
        updateOwnerLandlordError();
        updateFacilityIndicators();
      }
    });
    zonePanel.querySelector(".panel-close").addEventListener("click", dismissZonePanel);
    zonePanel.querySelector(".panel-cancel").addEventListener("click", dismissZonePanel);
    zonePanel.querySelector(".panel-backdrop").addEventListener("click", dismissZonePanel);
    zonePanel.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.stopPropagation();
        dismissZonePanel();
      }
    });
    zoneDeleteModal.querySelectorAll("[data-zone-delete-dismiss]").forEach((button) => {
      button.addEventListener("click", () => closeZoneDeleteModal());
    });
    zoneDeleteModal.querySelector("[data-zone-delete-confirm]").addEventListener("click", () => {
      if (pendingZoneRemovalIndex === null) return;
      removeZoneAt(pendingZoneRemovalIndex);
      closeZoneDeleteModal(facilityPanel.querySelector("[data-create-zone]"));
    });
    zoneDeleteModal.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closeZoneDeleteModal();
      }
    });
    zoneForm.addEventListener("submit", (event) => {
      event.preventDefault();
      if (!zoneForm.reportValidity()) return;
      const creatingZone = editingZoneIndex === null;
      const values = new FormData(zoneForm);
      const name = String(values.get("zoneName")).trim();
      const number = String(values.get("zoneNumber")).trim();
      const originalZone = editingZoneIndex === null ? null : contractCreationDraft.createdZones[editingZoneIndex];
      const updatedZone = {
        ...(originalZone || {}),
        id: originalZone?.id || number,
        number,
        name,
        commercialName: String(values.get("zoneCommercialName") || "").trim(),
        description: String(values.get("zoneDescription") || "").trim(),
        accessType: String(values.get("zoneAccessType") || ""),
        selected: originalZone?.selected ?? true,
        enforcementMethods: ["zoneDigitalPermit", "zonePayment", "zonePhysicalPermit", "zoneParkingDisc", "zoneParkingBays", "zoneConfinedAreas"]
          .filter((method) => zoneForm.elements.namedItem(method).checked)
          .map((method) => method.replace(/^zone/, "")),
      };
      if (editingZoneIndex === null) {
        contractCreationDraft.createdZones.push(updatedZone);
      } else {
        contractCreationDraft.createdZones[editingZoneIndex] = updatedZone;
      }
      resetZoneEditor();
      renderZones();
      selectFacilityTab("zones");
      dismissZonePanel();
      if (creatingZone) showToast("Zone created", `Successfully created zone ${name}`);
    });
    facilityForm.addEventListener("submit", (event) => {
      event.preventDefault();
      const editingFacility = Boolean(contractCreationDraft.editingFacilityId);
      if (!editingFacility) ownerLandlordValidationAttempted = true;
      updateOwnerLandlordError();
      const values = new FormData(facilityForm);
      const facilityNumber = String(values.get("facilityNumber")).trim();
      const facilityName = String(values.get("facilityName")).trim();
      const requiredGeneralFields = ["facilityNumber", "facilityName", "facilityAddress", "facilityZip", "facilityCity"];
      const missingGeneralField = requiredGeneralFields.find((name) => !String(values.get(name) || "").trim());
      if (missingGeneralField) {
        if (contractCreationDraft.ownerLandlordError) renderContacts();
        selectFacilityTab("general");
        const field = facilityForm.elements.namedItem(missingGeneralField);
        field.focus();
        field.reportValidity();
        return;
      }
      contactValidationAttempted = true;
      const emptyRoleContactIndex = contractCreationDraft.facilityContacts.findIndex(
        (contact) => !contact.roles?.length,
      );
      contractCreationDraft.facilityContacts.forEach((contact) => {
        contact.roleError = !contact.roles?.length;
      });
      updateOwnerLandlordError();
      const missingOwnerLandlord = !editingFacility && contractCreationDraft.ownerLandlordError;
      if (!editingFacility && !contractCreationDraft.createdZones.length) {
        if (emptyRoleContactIndex >= 0 || contractCreationDraft.ownerLandlordError) renderContacts();
        selectFacilityTab("zones");
        return;
      }
      if (emptyRoleContactIndex >= 0 || missingOwnerLandlord) {
        selectFacilityTab("contacts");
        renderContacts();
        if (emptyRoleContactIndex >= 0) {
          facilityPanel.querySelector(`[data-toggle-contact-roles="${emptyRoleContactIndex}"]`).focus();
        } else {
          const roleTrigger = facilityPanel.querySelector("[data-toggle-contact-roles]");
          (roleTrigger || facilityPanel.querySelector("[data-add-facility-contact]")).focus();
        }
        return;
      }
      const invalidContactEmail = [...facilityForm.querySelectorAll('[data-contact-field="email"]')].find(
        (input) => !input.validity.valid,
      );
      if (invalidContactEmail) {
        selectFacilityTab("contacts");
        invalidContactEmail.reportValidity();
        return;
      }
      if (!facilityForm.reportValidity()) return;
      const facilityAddress = [
        String(values.get("facilityAddress")).trim(),
        `${String(values.get("facilityZip")).trim()} ${String(values.get("facilityCity")).trim()}`,
      ].join(", ");
      const details = {
        number: facilityNumber,
        name: facilityName,
        address: String(values.get("facilityAddress")).trim(),
        zip: String(values.get("facilityZip")).trim(),
        city: String(values.get("facilityCity")).trim(),
        subdistrict: String(values.get("facilitySubdistrict") || ""),
        privateSharedRoad: Boolean(values.get("privateSharedRoad")),
      };
      const facility = {
        id: contractCreationDraft.editingFacilityId || `new-${facilityNumber}-${contractCreationDraft.createdFacilities.length + 1}`,
        number: facilityNumber,
        name: facilityName,
        address: facilityAddress,
        details,
        zones: contractCreationDraft.createdZones.map((zone) => ({
          ...zone,
          id: zone.id || zone.number,
          selected: zone.selected ?? !zone.mappedTo,
        })),
        contacts: contractCreationDraft.facilityContacts.map((contact) => ({ ...contact })),
      };
      if (contractCreationDraft.editingFacilityId) {
        const mappedIndex = contractCreationDraft.mappedFacilities.findIndex(
          (mapped) => mapped.id === contractCreationDraft.editingFacilityId,
        );
        if (mappedIndex < 0) {
          console.error(`Mapped facility ${contractCreationDraft.editingFacilityId} was not found.`);
          return;
        }
        contractCreationDraft.mappedFacilities[mappedIndex] = facility;
        const fixtureIndex = facilityFixtures.findIndex((fixture) => fixture.id === facility.id);
        if (fixtureIndex >= 0) facilityFixtures[fixtureIndex] = facility;
        const createdIndex = contractCreationDraft.createdFacilities.findIndex((created) => created.id === facility.id);
        if (createdIndex >= 0) contractCreationDraft.createdFacilities[createdIndex] = facility;
      } else {
        contractCreationDraft.createdFacilities.push(facility);
        contractCreationDraft.mappedFacilities.push(facility);
      }
      contractCreationDraft.editingFacilityId = null;
      contractCreationDraft.facilityDetails = {
        number: "",
        name: "",
        address: "",
        zip: "",
        city: "",
        subdistrict: "",
        privateSharedRoad: false,
      };
      contractCreationDraft.createdZones = [];
      contractCreationDraft.facilityContacts = [];
      contractCreationDraft.facilityTab = "general";
      setFacilityPanelMode(false);
      document.body.classList.remove("panel-open");
      refreshCreationScreen();
      showToast(
        editingFacility ? "Facility updated" : "Facility created",
        editingFacility
          ? `Successfully updated the facility ${facility.name}`
          : `Successfully created and mapped the facility ${facility.name}`,
        "right",
      );
    });

    search.addEventListener("input", () => {
      contractCreationDraft.facilitySearchQuery = search.value;
      renderSearchResults();
    });
    renderSearchResults();
    search.focus({ preventScroll: true });
    return;
  }

  const form = document.querySelector("#contract-create-form");
  const fields = ["number", "name", "agreedSpots"];
  const showError = (name, invalid) => {
    const field = form.querySelector(`[data-create-field="${name}"]`);
    const input = form.elements.namedItem(name);
    field.classList.toggle("has-error", invalid);
    field.querySelector(".contract-create-error").hidden = !invalid;
    input.setAttribute("aria-invalid", String(invalid));
  };

  fields.forEach((name) => {
    form.elements.namedItem(name).addEventListener("input", (event) => {
      if (event.currentTarget.value.trim()) showError(name, false);
    });
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const invalidFields = fields.filter((name) => {
      const input = form.elements.namedItem(name);
      const invalid = !input.value.trim() || (name === "agreedSpots" && Number(input.value) < 0);
      showError(name, invalid);
      return invalid;
    });

    if (invalidFields.length) {
      form.elements.namedItem(invalidFields[0]).focus();
      return;
    }

    const values = new FormData(form);
    contractCreationDraft = {
      number: String(values.get("number")).trim(),
      name: String(values.get("name")).trim(),
      description: String(values.get("description") || "").trim(),
      startDate: String(values.get("startDate") || ""),
      endDate: String(values.get("endDate") || ""),
      agreedSpots: String(values.get("agreedSpots") || ""),
      mappedFacilities: [],
      createdFacilities: [],
      facilitySearchQuery: "",
      editingFacilityId: null,
      facilityTab: "general",
      facilityDetails: {
        number: String(values.get("number")).trim(),
        name: String(values.get("name")).trim(),
        address: "",
        zip: "",
        city: "",
        subdistrict: "",
        privateSharedRoad: false,
      },
      createdZones: [],
      facilityContacts: [],
    };
    window.location.hash = "/contracts/new/facilities";
  });

  form.elements.namedItem("number").focus({ preventScroll: true });
}

function contractEditorChanges(form, section) {
  const values = new FormData(form);
  const get = (name) => String(values.get(name) || "");
  const checked = (name) => form.elements.namedItem(name).checked;

  if (section === "general") {
    return {
      contract: {
        name: get("name").trim(),
        number: get("number").trim(),
        startDate: formatDate(get("startDate")),
        endDate: formatDate(get("endDate")),
      },
      details: {
        description: get("description").trim(),
        agreedSpots: get("agreedSpots"),
      },
    };
  }

  if (section === "cancellation") {
    return {
      contract: {},
      details: {
        cancellationPermitted: get("cancellationPermitted") === "yes",
        eligibleToCancel: get("eligibleToCancel").trim(),
        feeType: get("feeType"),
        cancellationFeeAmount: get("cancellationFeeAmount"),
        thresholdLevelNumber: get("thresholdLevelNumber"),
        thresholdLevelPercent: get("thresholdLevelPercent"),
        increasedFee: get("increasedFee"),
        resetThresholdPeriod: get("resetThresholdPeriod"),
        cancellationNoticePeriod: get("cancellationNoticePeriod"),
      },
    };
  }

  if (section === "revenue") {
    return {
      contract: {},
      details: {
        sharingType: get("sharingType"),
        fixedAmount: get("fixedAmount"),
        receivedPeriod: get("receivedPeriod"),
        stpShare: get("stpShare"),
        ltpShare: get("ltpShare"),
        controlFeeShare: get("controlFeeShare"),
        businessPortalLicense: checked("businessPortalLicense"),
        administrationFee: checked("administrationFee"),
        physicalPermitsEnabled: checked("physicalPermitsEnabled"),
        physicalFreeCount: get("physicalFreeCount"),
        physicalCost: get("physicalCost"),
        guestPermitsEnabled: checked("guestPermitsEnabled"),
        guestFreeCount: get("guestFreeCount"),
        guestCost: get("guestCost"),
        offsetOutstandingBalance: checked("offsetOutstandingBalance"),
        sharingAfterReminder: checked("sharingAfterReminder"),
      },
    };
  }

  const recipientDiffers = checked("recipientDiffers");
  const landlordAccount = get("landlordAccount");
  return {
    contract: {},
    details: {
      landlordAccount,
      mainContact: get("mainContact"),
      paymentResponsibility: get("paymentResponsibility"),
      paymentEntity: get("paymentResponsibility") === "external" ? get("paymentEntity").trim() : landlordAccount,
      locationResponsibility: get("locationResponsibility"),
      facilityAdministrator: get("facilityAdministrator"),
      recipientDiffers,
      recipient: recipientDiffers ? get("recipient").trim() : landlordAccount,
    },
  };
}

function refreshContractEditorConditions(form) {
  syncRadioCards(form);

  const value = (name) => form.querySelector(`[name="${name}"]:checked`)?.value;

  const cancellationAllowed = value("cancellationPermitted") === "yes";
  const cancellationEligibility = form.querySelector("[data-cancellation-eligibility]");
  const cancellationFees = form.querySelector("[data-cancellation-fees]");
  const cancellationNotice = form.querySelector("[data-cancellation-notice]");
  if (cancellationEligibility) cancellationEligibility.hidden = !cancellationAllowed;
  if (cancellationFees) cancellationFees.hidden = !cancellationAllowed;
  if (cancellationNotice) cancellationNotice.hidden = !cancellationAllowed;

  const thresholdFields = form.querySelector("[data-threshold-fields]");
  const linearFields = form.querySelector("[data-linear-fields]");
  const feeType = value("feeType");
  if (thresholdFields) thresholdFields.hidden = value("feeType") !== "threshold";
  if (linearFields) linearFields.hidden = feeType !== "linear";

  const sharingType = value("sharingType");
  const flatFields = form.querySelector("[data-flat-fields]");
  const percentageFields = form.querySelector("[data-percentage-fields]");
  if (flatFields) flatFields.hidden = !["flat", "combination"].includes(sharingType);
  if (percentageFields) percentageFields.hidden = !["percentage", "combination"].includes(sharingType);

  const physicalFields = form.querySelector("[data-physical-fields]");
  const guestFields = form.querySelector("[data-guest-fields]");
  const physicalToggle = form.elements.namedItem("physicalPermitsEnabled");
  const guestToggle = form.elements.namedItem("guestPermitsEnabled");
  if (physicalFields && physicalToggle) physicalFields.hidden = !physicalToggle.checked;
  if (guestFields && guestToggle) guestFields.hidden = !guestToggle.checked;

  const recipientField = form.querySelector("[data-recipient-field]");
  const recipientToggle = form.elements.namedItem("recipientDiffers");
  if (recipientField && recipientToggle) recipientField.hidden = !recipientToggle.checked;

  const externalPaymentField = form.querySelector("[data-external-payment]");
  if (externalPaymentField) externalPaymentField.hidden = value("paymentResponsibility") !== "external";
}

function clearContractPermitAdministratorError(form, errors, name) {
  if (!errors[name]) return;
  delete errors[name];
  const field = form.querySelector(`[data-product-field="${name}"]`);
  field?.classList.remove("has-error");
  field?.querySelector(".contract-create-error")?.remove();
  const control = field?.querySelector("input, select");
  control?.setAttribute("aria-invalid", "false");
  control?.removeAttribute("aria-describedby");
}

function bindContractPermitAdministrators(contract) {
  const addButton = document.querySelector("[data-add-contract-admin]");
  const administrators = (contract.permitAdministrators ||= []);

  addButton?.addEventListener("click", () => {
    contractPermitAdministratorDrafts.set(contract.recordId, emptyContractPermitAdministrator());
    contractPermitAdministratorErrorMap.set(contract.recordId, {});
    render();
    document.querySelector("#contract-permit-admin-form [name='admin-0-firstName']")?.focus({ preventScroll: true });
  });

  const form = document.querySelector("#contract-permit-admin-form");
  const draft = contractPermitAdministratorDrafts.get(contract.recordId);
  if (!form || !draft) return;

  const facilities = contractFacilities(contract);
  const products = contractProducts(contract);
  const errors = contractPermitAdministratorErrorMap.get(contract.recordId) || {};

  form.addEventListener("input", (event) => {
    const target = event.target;
    if (!target.dataset.adminField || target.type === "checkbox") return;
    draft[target.dataset.adminField] = target.value;
    if (target.value.trim()) clearContractPermitAdministratorError(form, errors, target.name);
  });

  form.addEventListener("change", (event) => {
    const target = event.target;
    const field = target.dataset.adminField;
    if (!field) return;

    if (field === "canInviteSubadmins") {
      draft.canInviteSubadmins = target.checked;
      return;
    }

    draft[field] = target.value;
    clearContractPermitAdministratorError(form, errors, target.name);

    if (field === "scope") {
      draft.facilityId = target.value === "facility" && facilities.length === 1 ? facilities[0].id : "";
      draft.productId = target.value === "product" && products.length === 1 ? products[0].id : "";
      delete errors["admin-0-facilityId"];
      delete errors["admin-0-productId"];
      contractPermitAdministratorErrorMap.set(contract.recordId, errors);
      render();
      document.querySelector(`#contract-permit-admin-form [name="${target.name}"]`)?.focus({ preventScroll: true });
      return;
    }

    if (target.value) clearContractPermitAdministratorError(form, errors, target.name);
  });

  form.addEventListener("click", (event) => {
    if (!event.target.closest("[data-cancel-contract-admin]")) return;
    contractPermitAdministratorDrafts.delete(contract.recordId);
    contractPermitAdministratorErrorMap.delete(contract.recordId);
    render();
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    const validationErrors = contractPermitAdministratorErrors(draft, facilities, products);
    contractPermitAdministratorErrorMap.set(contract.recordId, validationErrors);
    if (Object.keys(validationErrors).length) {
      render();
      const invalid = document.querySelector("#contract-permit-admin-form [aria-invalid='true']");
      invalid?.focus({ preventScroll: true });
      invalid?.scrollIntoView({ block: "center" });
      return;
    }

    administrators.push({
      ...draft,
      id: `contract-admin-${Date.now()}`,
      firstName: draft.firstName.trim(),
      lastName: draft.lastName.trim(),
      email: draft.email.trim(),
    });
    const changedAt = formatMetadataDate(new Date());
    contract.details.lastChanged = changedAt;
    contract.details.version = Number(contract.details.version || 0) + 1;
    contract.details.history.unshift({
      type: "Permit administrator added",
      date: changedAt.replace(" ", ", "),
      user: "Gert Bangels",
    });
    contractPermitAdministratorDrafts.delete(contract.recordId);
    contractPermitAdministratorErrorMap.delete(contract.recordId);
    render();
    showToast("Permit administrator added", `${draft.firstName.trim()} ${draft.lastName.trim()} was added to ${contract.name}.`);
  });
}

function bindContractDetail(contract) {
  const overlayHost = document.querySelector("#contract-overlay-host");
  const historyLayer = document.querySelector("[data-contract-history-modal]");
  const historyButton = document.querySelector(".contract-history-button");
  let activeEditButton = null;
  let closeTimer;

  bindToast();
  recentlyModifiedContractId = null;

  document.querySelector(".contract-back-button").addEventListener("click", () => {
    window.location.hash = "/contracts";
  });

  document.querySelectorAll("[data-contract-tab]").forEach((tab) => {
    tab.addEventListener("click", () => {
      contractActiveTabs.set(contract.recordId, tab.dataset.contractTab);
      render();
    });
  });

  if (contractActiveTabs.get(contract.recordId) === "permit-administrators") {
    bindContractPermitAdministrators(contract);
  }

  function closeHistory() {
    historyLayer.hidden = true;
    document.body.classList.remove("panel-open");
    historyButton.focus();
  }

  historyButton.addEventListener("click", () => {
    historyLayer.hidden = false;
    document.body.classList.add("panel-open");
    historyLayer.querySelector(".contract-modal-close").focus();
  });
  historyLayer.querySelector(".contract-modal-close").addEventListener("click", closeHistory);
  historyLayer.querySelector(".contract-modal-backdrop").addEventListener("click", closeHistory);

  function applyContractChanges(changes, section, scope) {
    Object.assign(contract, changes.contract);
    Object.assign(contract.details, changes.details);
    if (scope) contract.details.appliedScope = scope;
    contract.details.lastChanged = formatMetadataDate(new Date());
    contract.details.version += 1;
    const sectionNames = {
      general: "General",
      cancellation: "Control fee cancellation rules",
      revenue: "Revenue & Payments",
      companies: "Companies & Contacts",
    };
    const timestamp = formatMetadataDate(new Date()).replace(" ", ", ");
    contract.details.history.unshift({
      type: `${sectionNames[section]} section modified`,
      date: timestamp,
      user: "Gert Bangels",
    });
    const start = dateInputValue(contract.startDate);
    const end = dateInputValue(contract.endDate);
    const today = todayInputValue();
    contract.status = end && end < today ? "Expired" : start > today ? "Scheduled" : "Active";
    recentlyModifiedContractId = contract.recordId;
    render();
  }

  function openApplyModal(changes, section) {
    overlayHost.insertAdjacentHTML("beforeend", applyChangesModalMarkup());
    const layer = overlayHost.querySelector("[data-apply-changes-modal]");
    const form = layer.querySelector("form");
    const closeButton = layer.querySelector(".contract-modal-close");
    const cancelButton = layer.querySelector(".panel-cancel");

    function dismiss() {
      layer.remove();
      document.body.classList.remove("panel-open");
      activeEditButton?.focus();
    }

    closeButton.addEventListener("click", dismiss);
    cancelButton.addEventListener("click", dismiss);
    layer.querySelector(".contract-modal-backdrop").addEventListener("click", dismiss);
    form.addEventListener("change", () => syncRadioCards(form));
    layer.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        dismiss();
      }
    });
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      const scope = new FormData(form).get("applyScope");
      dismiss();
      applyContractChanges(changes, section, scope);
    });
    closeButton.focus();
  }

  function openEditor(section, button) {
    activeEditButton = button;
    overlayHost.innerHTML = contractEditPanelMarkup(contract, section);
    const component = overlayHost.querySelector(".contract-edit-component");
    const form = component.querySelector(".contract-edit-form");
    document.body.classList.add("panel-open");
    requestAnimationFrame(() => component.classList.add("is-open"));
    refreshContractEditorConditions(form);

    const closePanel = (afterClose) => {
      window.clearTimeout(closeTimer);
      component.classList.remove("is-open");
      closeTimer = window.setTimeout(() => {
        component.remove();
        if (!afterClose) {
          document.body.classList.remove("panel-open");
          activeEditButton?.focus();
        } else {
          afterClose();
        }
      }, 250);
    };

    component.querySelector(".panel-close").addEventListener("click", () => closePanel());
    component.querySelector(".panel-cancel").addEventListener("click", () => closePanel());
    component.querySelector(".panel-backdrop").addEventListener("click", () => closePanel());
    component.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        closePanel();
      }
    });
    form.addEventListener("change", () => refreshContractEditorConditions(form));
    form.addEventListener("submit", (event) => {
      event.preventDefault();
      if (section === "general") {
        const startDate = form.elements.namedItem("startDate");
        const endDate = form.elements.namedItem("endDate");
        endDate.setCustomValidity(
          startDate.value && endDate.value && endDate.value < startDate.value
            ? "End date must be on or after the start date."
            : "",
        );
      }
      if (!form.reportValidity()) return;
      const changes = contractEditorChanges(form, section);
      closePanel(() => {
        if (section === "general") {
          applyContractChanges(changes, section);
          return;
        }
        openApplyModal(changes, section);
      });
    });
    component.querySelector(".panel-close").focus();
  }

  document.querySelectorAll("[data-contract-edit]").forEach((button) => {
    button.addEventListener("click", () => openEditor(button.dataset.contractEdit, button));
  });
}

const userFirstNames = ["Anders", "Mette", "Lars", "Sofie", "Jens", "Camilla", "Søren", "Ida", "Mikkel", "Line", "Peter", "Maria", "Rasmus", "Freja", "Mads", "Emma", "Frederik", "Astrid", "Niels", "Karen", "Jonas", "Signe", "Henrik", "Laura", "Kasper", "Julie", "Morten", "Anne", "Thomas", "Cecilie"];
const userLastNames = ["Jensen", "Nielsen", "Hansen", "Pedersen", "Andersen", "Christensen", "Larsen", "Sørensen", "Rasmussen", "Jørgensen", "Petersen", "Madsen", "Kristensen", "Olsen", "Thomsen", "Poulsen", "Johansen", "Møller", "Mortensen", "Lund", "Holm", "Kjær", "Dahl", "Bach"];
const userStreets = [
  ["Nørrebrogade", "2200 København N"],
  ["Vesterbrogade", "1620 København V"],
  ["Strandvejen", "2900 Hellerup"],
  ["Søndergade", "8000 Aarhus C"],
  ["Vestergade", "5000 Odense C"],
  ["Boulevarden", "9000 Aalborg"],
  ["Kongensgade", "6700 Esbjerg"],
  ["Algade", "4000 Roskilde"],
  ["Gladsaxevej", "2860 Søborg"],
  ["Jernbanegade", "7100 Vejle"],
];
const userStatuses = ["Active", "Active", "Active", "Active", "Invited", "Deactivated"];

const userTypes = [
  {
    id: "residents",
    label: "Residents",
    singular: "resident",
    total: 248,
    icon: '<path d="M3 11.5 12 4l9 7.5M5.5 9.5V20h13V9.5M10 20v-5h4v5" />',
    columns: [
      { label: "Name", value: (user) => user.name, className: "user-name-column" },
      { label: "E-mail", value: (user) => user.email },
      { label: "Telephone", value: (user) => user.phone, className: "user-phone-column" },
      { label: "Address", value: (user) => user.address },
      { label: "Facility", value: (user) => user.facility },
      { label: "Permits", value: (user) => String(user.permitCount), className: "user-count-column" },
    ],
  },
  {
    id: "permit-administrators",
    label: "Permit Administrators",
    singular: "permit administrator",
    total: 37,
    icon: '<path d="M12 3 5 6v5c0 4.5 3 8.3 7 10 4-1.7 7-5.5 7-10V6z" /><path d="m9 12 2 2 4-4" />',
    columns: [
      { label: "Name", value: (user) => user.name, className: "user-name-column" },
      { label: "E-mail", value: (user) => user.email, className: "user-email-column" },
      { label: "Telephone", value: (user) => user.phone, className: "user-phone-column" },
      { label: "Operating level", value: (user) => user.scopeLabel, className: "user-scope-column" },
      { label: "Permits issued", value: (user) => String(user.permitCount), className: "user-count-column" },
      { label: "Last login", value: (user) => user.lastLogin, className: "user-date-column" },
    ],
  },
  {
    id: "employees",
    label: "Employees",
    singular: "employee",
    total: 164,
    icon: '<rect x="3" y="7.5" width="18" height="12.5" rx="1.5" /><path d="M8.5 7.5V5a1 1 0 0 1 1-1h5a1 1 0 0 1 1 1v2.5M3 13h18" />',
    columns: [
      { label: "Name", value: (user) => user.name, className: "user-name-column" },
      { label: "E-mail", value: (user) => user.email },
      { label: "Telephone", value: (user) => user.phone, className: "user-phone-column" },
      { label: "Company", value: (user) => user.company },
      { label: "Facility", value: (user) => user.facility },
      { label: "Permits", value: (user) => String(user.permitCount), className: "user-count-column" },
    ],
  },
];
const usersByType = {};

function emailSlug(value) {
  return value.toLowerCase().replace(/æ/g, "ae").replace(/ø/g, "o").replace(/å/g, "aa").replace(/[^a-z]/g, "");
}

function randomDanishPhone() {
  return `+45 ${randomInt(20, 99)} ${randomInt(10, 99)} ${randomInt(10, 99)} ${randomInt(10, 99)}`;
}

function permitAdministratorScopeLabel(admin) {
  return {
    contract: "Contract",
    facility: "Parking facility",
    product: "Product",
  }[admin.scope] || "—";
}

function randomPermitAdministratorScope(contract) {
  const facilities = contractFacilities(contract);
  const products = contractProducts(contract);
  const scopeOptions = [
    "contract",
    ...(facilities.length ? ["facility"] : []),
    ...(products.length ? ["product"] : []),
  ];
  const scope = pick(scopeOptions);
  const admin = {
    scope,
    facilityId: scope === "facility" ? pick(facilities).id : "",
    productId: scope === "product" ? pick(products).id : "",
  };
  return { ...admin, scopeLabel: permitAdministratorScopeLabel(admin) };
}

function randomUser(type, index) {
  const firstName = pick(userFirstNames);
  const lastName = pick(userLastNames);
  const status = pick(userStatuses);
  const employer = pick(landlordAccounts);
  const domain = type.id === "employees" ? `${emailSlug(employer.name.split(" ")[0])}.dk` : pick(["gmail.com", "outlook.dk", "mail.dk", "hotmail.com"]);
  const [street, city] = pick(userStreets);
  const contract = pick(contracts);
  const lastLogin = new Date(Date.now() - randomInt(0, 60) * 86400000);
  const scopeDetails = type.id === "permit-administrators" ? randomPermitAdministratorScope(contract) : {};
  return {
    id: `${type.id}-${index}`,
    name: `${firstName} ${lastName}`,
    email: `${emailSlug(firstName)}.${emailSlug(lastName)}${Math.random() < 0.3 ? randomInt(1, 99) : ""}@${domain}`,
    phone: randomDanishPhone(),
    address: `${street} ${randomInt(1, 180)}, ${city}`,
    facility: pick(facilityFixtures).name,
    contract: `${contract.name} – #${contract.number}`,
    ...scopeDetails,
    company: employer.name,
    permitCount: status === "Invited" ? 0 : randomInt(type.id === "permit-administrators" ? 5 : 0, type.id === "permit-administrators" ? 640 : 4),
    lastLogin: status === "Invited" ? "—" : formatDateObject(lastLogin),
    status,
  };
}

function usersFor(type) {
  usersByType[type.id] ||= Array.from({ length: type.total }, (_, index) => randomUser(type, index));
  return usersByType[type.id];
}

function selectedUserType() {
  return userTypes.find((type) => type.id === "permit-administrators");
}

function userRowMarkup(type, user, visibleColumns) {
  return `
    <tr class="user-row">
      ${type.columns
        .filter((column) => visibleColumns.has(column.label))
        .map((column) => {
          const value = column.value(user);
          return `<td${column.className ? ` class="${column.className}"` : ""} title="${escapeHtml(value)}">${escapeHtml(value)}</td>`;
        })
        .join("")}
      ${visibleColumns.has("Status") ? `<td class="status-cell">${statusMarkup(user.status)}</td>` : ""}
    </tr>
  `;
}

const userTableColumnWidths = {
  Name: 140,
  "E-mail": 180,
  Telephone: 120,
  "Operating level": 130,
  Address: 220,
  Facility: 180,
  Company: 180,
  Permits: 105,
  "Permits issued": 105,
  "Last login": 120,
  Status: 112,
};

function userTableColumnsMarkup(type, visibleColumns) {
  const columns = [...type.columns, { label: "Status", className: "status-column" }];
  const visible = columns.filter((column) => visibleColumns.has(column.label));
  return {
    colgroup: visible.map((column) => `<col${column.className ? ` class="${column.className}"` : ""} />`).join(""),
    header: visible.map((column) => `<th scope="col">${escapeHtml(column.label)}</th>`).join(""),
    minWidth: visible.reduce((width, column) => width + (userTableColumnWidths[column.label] || 150), 0),
  };
}

function usersPermitAdministratorScopeChoices() {
  const choices = {
    contracts: contracts.map((contract) => ({
      value: contract.recordId,
      contractId: contract.recordId,
      label: `${contract.name} – #${contract.number}`,
    })),
    facilities: [],
    products: [],
  };
  contracts.forEach((contract) => {
    contractFacilities(contract).forEach((facility) => {
      choices.facilities.push({
        value: `facility-${choices.facilities.length}`,
        contractId: contract.recordId,
        facilityId: facility.id,
        label: `${facility.name} – #${facility.number} · ${contract.name} – #${contract.number}`,
      });
    });
    contractProducts(contract).forEach((product) => {
      choices.products.push({
        value: `product-${choices.products.length}`,
        contractId: contract.recordId,
        productId: product.id,
        label: `${product.name} · ${contract.name} – #${contract.number}`,
      });
    });
  });
  return choices;
}

function usersPermitAdministratorTargetField(label, field, value, choices, errors) {
  const name = `admin-0-${field}`;
  const error = errors[name];
  return `
    <div class="contract-create-field${error ? " has-error" : ""}" data-product-field="${name}">
      <label for="users-admin-${name}">${escapeHtml(label)}</label>
      ${selectControlMarkup(`
        <select id="users-admin-${name}" class="form-control select-control" name="${name}" data-admin-field="${field}" aria-invalid="${Boolean(error)}"${error ? ` aria-describedby="product-field-${name}-error"` : ""}>
          <option value="">Select ${escapeHtml(label.toLowerCase())}</option>
          ${choices
            .map((choice) => `<option value="${escapeHtml(choice.value)}"${choice.value === value ? " selected" : ""}>${escapeHtml(choice.label)}</option>`)
            .join("")}
        </select>
      `)}
      ${productFieldError(name, errors)}
    </div>
  `;
}

function usersPermitAdministratorScopeMarkup(admin, errors, choices) {
  const scopeOptions = [
    { value: "contract", label: "Contract", unavailable: choices.contracts.length === 0 },
    { value: "facility", label: "Parking facility", unavailable: choices.facilities.length === 0 },
    { value: "product", label: "Product", unavailable: choices.products.length === 0 },
  ];
  const scopeName = "admin-0-scope";
  const scopeError = errors[scopeName];
  let targetMarkup = "";

  if (admin.scope === "contract") {
    targetMarkup = usersPermitAdministratorTargetField(
      "Contract",
      "contractId",
      admin.contractId,
      choices.contracts,
      errors,
    );
  } else if (admin.scope === "facility") {
    const selected = choices.facilities.find(
      (choice) => choice.contractId === admin.contractId && choice.facilityId === admin.facilityId,
    );
    targetMarkup = usersPermitAdministratorTargetField(
      "Parking facility",
      "facilityId",
      selected?.value || "",
      choices.facilities,
      errors,
    );
  } else if (admin.scope === "product") {
    const selected = choices.products.find(
      (choice) => choice.contractId === admin.contractId && choice.productId === admin.productId,
    );
    targetMarkup = usersPermitAdministratorTargetField(
      "Product",
      "productId",
      selected?.value || "",
      choices.products,
      errors,
    );
  }

  return `
    <div class="contract-admin-scope-fields">
      <div class="contract-create-field${scopeError ? " has-error" : ""}" data-product-field="${scopeName}">
        <label for="users-admin-${scopeName}">Operating level</label>
        ${selectControlMarkup(`
          <select id="users-admin-${scopeName}" class="form-control select-control" name="${scopeName}" data-admin-field="scope" aria-invalid="${Boolean(scopeError)}"${scopeError ? ` aria-describedby="product-field-${scopeName}-error"` : ""}>
            ${scopeOptions
              .map((option) => `<option value="${option.value}"${admin.scope === option.value ? " selected" : ""}${option.unavailable ? " disabled" : ""}>${option.label}${option.unavailable ? " (not available)" : ""}</option>`)
              .join("")}
          </select>
        `)}
        ${productFieldError(scopeName, errors)}
      </div>
      ${targetMarkup}
    </div>
  `;
}

function usersPermitAdministratorPanelContentMarkup(admin, errors, choices) {
  return `
    <div class="contract-permit-admin-form users-permit-admin-panel-content">
      ${productAdministratorCardMarkup(admin, 0, errors, false, usersPermitAdministratorScopeMarkup(admin, errors, choices))}
    </div>
  `;
}

function usersPermitAdministratorErrors(admin, choices) {
  const contract = contracts.find((item) => item.recordId === admin.contractId);
  const errors = productAdministratorErrors({ administratorSetup: "default", administrators: [admin] });
  if (admin.scope === "contract" && !contract) errors["admin-0-contractId"] = "Select a contract";
  if (admin.scope === "facility" && !choices.facilities.some(
    (choice) => choice.contractId === admin.contractId && choice.facilityId === admin.facilityId,
  )) {
    errors["admin-0-facilityId"] = "Select a parking facility";
  }
  if (admin.scope === "product" && !choices.products.some(
    (choice) => choice.contractId === admin.contractId && choice.productId === admin.productId,
  )) {
    errors["admin-0-productId"] = "Select a product";
  }
  return errors;
}

function usersMarkup(type) {
  const statuses = [...new Set(userStatuses)];
  const visibleColumns = new Set([...type.columns.map((column) => column.label), "Status"]);
  const tableColumns = userTableColumnsMarkup(type, visibleColumns);

  return `
    ${headerMarkup()}
    <div class="contracts-workspace users-workspace">
      <main class="contracts-main users-main">
        <section class="permits-card" aria-labelledby="users-title">
          <div class="card-heading">
            <span class="icon-box icon-box-large"><img src="assets/icon-card.svg" alt="" /></span>
            <h1 id="users-title">${escapeHtml(type.label)}</h1>
            <div class="table-actions">
              <label class="search-shell">
                <span class="search-field">
                  <img src="assets/icon-search.svg" alt="" />
                  <input id="user-search" type="search" placeholder="Name, e-mail or telephone" autocomplete="off" aria-label="Search ${escapeHtml(type.label.toLowerCase())}" />
                </span>
              </label>
              <div class="users-table-settings">
                <button class="outline-button table-settings-button" type="button" aria-label="Table settings" aria-expanded="false" aria-controls="user-table-settings">
                  <img src="assets/sliders(regular-fa).svg" alt="" />
                </button>
                <div id="user-table-settings" class="product-dropdown user-settings-dropdown" role="dialog" aria-label="Table settings" hidden>
                  <div class="user-settings-heading">
                    <strong>Table settings</strong>
                    <button class="user-settings-reset" type="button" data-user-settings-reset>Reset</button>
                  </div>
                  <fieldset class="user-settings-group">
                    <legend>Filter</legend>
                    <div class="user-settings-options">
                      <strong>Status</strong>
                      ${statuses
                        .map(
                          (status) => `
                            <label class="user-settings-option">
                              <input type="checkbox" data-user-status-filter="${escapeHtml(status)}" checked />
                              <span>${escapeHtml(status)}</span>
                            </label>
                          `,
                        )
                        .join("")}
                    </div>
                  </fieldset>
                  <fieldset class="user-settings-group">
                    <legend>Visible columns</legend>
                    <div class="user-settings-options">
                      ${[...type.columns.map((column) => column.label), "Status"]
                        .map(
                          (label) => `
                            <label class="user-settings-option">
                              <input type="checkbox" data-user-column="${escapeHtml(label)}" checked />
                              <span>${escapeHtml(label)}</span>
                            </label>
                          `,
                        )
                        .join("")}
                    </div>
                  </fieldset>
                </div>
              </div>
              <button class="add-button" type="button" data-add-user-admin aria-label="Add ${escapeHtml(type.singular)}" title="Add ${escapeHtml(type.singular)}">
                <img src="assets/icon-add.svg" alt="" />
              </button>
            </div>
          </div>
          <div class="table-scroll">
            <table class="permit-table users-table" style="min-width:${tableColumns.minWidth}px">
              <colgroup>${tableColumns.colgroup}</colgroup>
              <thead>
                <tr>${tableColumns.header}</tr>
              </thead>
              <tbody></tbody>
            </table>
            <p class="no-results" hidden>No ${escapeHtml(type.label.toLowerCase())} match the selected filters.</p>
            <div class="load-sentinel" aria-hidden="true"></div>
          </div>
        </section>
      </main>
    </div>
    ${slideOutPanelMarkup("Add Permit Administrator", "", {
      componentClass: "users-permit-admin-component",
      formClass: "users-permit-admin-form",
      formId: "users-permit-admin-form",
      titleId: "users-permit-admin-title",
      noValidate: true,
    })}
  `;
}

function bindUsers(type) {
  const users = usersFor(type);
  const table = document.querySelector(".users-table");
  const body = document.querySelector(".users-table tbody");
  const scroller = document.querySelector(".users-main .table-scroll");
  const sentinel = document.querySelector(".users-main .load-sentinel");
  const search = document.querySelector("#user-search");
  const noResults = document.querySelector(".users-main .no-results");
  const settings = document.querySelector(".users-table-settings");
  const settingsButton = settings.querySelector(".table-settings-button");
  const settingsMenu = settings.querySelector(".user-settings-dropdown");
  const addAdminButton = document.querySelector("[data-add-user-admin]");
  const adminPanel = document.querySelector(".users-permit-admin-component");
  const adminPanelContent = adminPanel.querySelector(".slide-panel-content");
  const adminForm = adminPanel.querySelector("#users-permit-admin-form");
  const adminScopeChoices = usersPermitAdministratorScopeChoices();
  let settingsMenuPlaceholder = null;
  adminPanel.querySelector(".panel-save").textContent = "Add permit administrator";
  const statusFilters = [...settingsMenu.querySelectorAll("[data-user-status-filter]")];
  const columnFilters = [...settingsMenu.querySelectorAll("[data-user-column]")];
  const defaultStatuses = statusFilters.map((filter) => filter.dataset.userStatusFilter);
  const defaultVisibleColumns = columnFilters.map((filter) => filter.dataset.userColumn);
  const batchSize = 30;
  let query = "";
  let statuses = new Set(defaultStatuses);
  let visibleColumns = new Set(defaultVisibleColumns);
  let filteredUsers = users;
  let rendered = 0;
  let adminDraft = null;
  let adminErrors = {};

  const updateSettingsIndicator = () => {
    const sameValues = (values, defaults) => values.size === defaults.length && defaults.every((value) => values.has(value));
    const modified = !sameValues(statuses, defaultStatuses) || !sameValues(visibleColumns, defaultVisibleColumns);
    settingsButton.dataset.settingsModified = String(modified);
    settingsButton.setAttribute("aria-label", modified ? "Table settings (modified)" : "Table settings");
  };
  updateSettingsIndicator();

  const matches = (user) => {
    if (!statuses.has(user.status)) return false;
    if (!query) return true;
    const digits = query.replace(/\D/g, "");
    return (
      `${user.name} ${user.email}`.toLowerCase().includes(query) ||
      (digits.length > 0 && user.phone.replace(/\D/g, "").includes(digits))
    );
  };

  const renderColumns = () => {
    const markup = userTableColumnsMarkup(type, visibleColumns);
    table.style.minWidth = `${markup.minWidth}px`;
    table.querySelector("colgroup").innerHTML = markup.colgroup;
    table.querySelector("thead tr").innerHTML = markup.header;
    body.innerHTML = filteredUsers.slice(0, rendered).map((user) => userRowMarkup(type, user, visibleColumns)).join("");
  };

  const applyFilters = () => {
    filteredUsers = users.filter(matches);
    rendered = 0;
    body.innerHTML = "";
    renderMore();
    scroller.scrollTop = 0;
  };

  const positionSettingsMenu = () => {
    if (settingsMenu.hidden) return;

    const gutter = 16;
    const viewportWidth = document.documentElement.clientWidth;
    const viewportHeight = window.innerHeight;
    const buttonRect = settingsButton.getBoundingClientRect();
    const menuWidth = Math.min(340, Math.max(0, viewportWidth - gutter * 2));
    settingsMenu.style.width = `${menuWidth}px`;
    settingsMenu.style.maxHeight = `${Math.max(0, Math.min(560, viewportHeight - gutter * 2))}px`;

    const menuRect = settingsMenu.getBoundingClientRect();
    const maxLeft = Math.max(gutter, viewportWidth - menuWidth - gutter);
    const left = Math.min(Math.max(buttonRect.right - menuWidth, gutter), maxLeft);
    let top = buttonRect.bottom + 8;
    if (top + menuRect.height > viewportHeight - gutter) {
      const aboveButton = buttonRect.top - menuRect.height - 8;
      top = aboveButton >= gutter ? aboveButton : viewportHeight - menuRect.height - gutter;
    }
    const maxTop = Math.max(gutter, viewportHeight - menuRect.height - gutter);

    settingsMenu.style.left = `${left}px`;
    settingsMenu.style.top = `${Math.min(Math.max(top, gutter), maxTop)}px`;
  };

  const closeSettingsMenu = (restoreFocus = false) => {
    settingsMenu.hidden = true;
    settingsButton.setAttribute("aria-expanded", "false");
    if (settingsMenuPlaceholder?.parentNode) {
      settingsMenuPlaceholder.after(settingsMenu);
      settingsMenuPlaceholder.remove();
      settingsMenuPlaceholder = null;
    }
    if (restoreFocus) settingsButton.focus();
  };

  const renderAdminPanelContent = (focusSelector) => {
    const scrollTop = adminPanelContent.scrollTop;
    adminPanelContent.innerHTML = usersPermitAdministratorPanelContentMarkup(adminDraft, adminErrors, adminScopeChoices);
    adminPanelContent.scrollTop = scrollTop;
    if (focusSelector) adminForm.querySelector(focusSelector)?.focus({ preventScroll: true });
  };

  const openAdminPanel = () => {
    adminDraft = { ...emptyContractPermitAdministrator(), contractId: "" };
    adminErrors = {};
    renderAdminPanelContent();
    adminPanel.hidden = false;
    document.body.classList.add("panel-open");
    requestAnimationFrame(() => {
      adminPanel.classList.add("is-open");
      adminForm.querySelector('[name="admin-0-firstName"]')?.focus({ preventScroll: true });
    });
  };

  const closeAdminPanel = (restoreFocus = true) => {
    adminPanel.classList.remove("is-open");
    adminPanel.hidden = true;
    document.body.classList.remove("panel-open");
    adminDraft = null;
    adminErrors = {};
    if (restoreFocus) addAdminButton.focus({ preventScroll: true });
  };

  function renderMore() {
    const next = filteredUsers.slice(rendered, rendered + batchSize);
    const html = next.map((user) => userRowMarkup(type, user, visibleColumns)).join("");
    rendered += next.length;
    body.insertAdjacentHTML("beforeend", html);
    noResults.hidden = filteredUsers.length > 0;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting) && rendered < filteredUsers.length) {
        renderMore();
        requestAnimationFrame(() => {
          observer.unobserve(sentinel);
          observer.observe(sentinel);
        });
      }
    },
    { root: scroller, rootMargin: "200px" },
  );

  addAdminButton.addEventListener("click", openAdminPanel);
  adminPanel.querySelector(".panel-close").addEventListener("click", () => closeAdminPanel());
  adminPanel.querySelector(".panel-cancel").addEventListener("click", () => closeAdminPanel());
  adminPanel.querySelector(".panel-backdrop").addEventListener("click", () => closeAdminPanel());

  adminPanel.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      closeAdminPanel();
      return;
    }
    if (event.key !== "Tab") return;
    const focusableElements = [
      ...adminPanel.querySelectorAll('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)'),
    ];
    const firstElement = focusableElements[0];
    const lastElement = focusableElements[focusableElements.length - 1];
    if (event.shiftKey && document.activeElement === firstElement) {
      event.preventDefault();
      lastElement.focus();
    } else if (!event.shiftKey && document.activeElement === lastElement) {
      event.preventDefault();
      firstElement.focus();
    }
  });

  adminForm.addEventListener("input", (event) => {
    const target = event.target;
    const field = target.dataset.adminField;
    if (!field || target.type === "checkbox") return;
    adminDraft[field] = target.value;
    if (target.value.trim()) clearContractPermitAdministratorError(adminForm, adminErrors, target.name);
  });

  adminForm.addEventListener("change", (event) => {
    const target = event.target;
    const field = target.dataset.adminField;
    if (!field) return;
    if (field === "canInviteSubadmins") {
      adminDraft.canInviteSubadmins = target.checked;
      return;
    }

    if (field === "scope") {
      adminDraft.scope = target.value;
      adminDraft.contractId = "";
      adminDraft.facilityId = "";
      adminDraft.productId = "";
      clearContractPermitAdministratorError(adminForm, adminErrors, target.name);
      delete adminErrors["admin-0-contractId"];
      delete adminErrors["admin-0-scope"];
      delete adminErrors["admin-0-facilityId"];
      delete adminErrors["admin-0-productId"];
      renderAdminPanelContent(`[name="${target.name}"]`);
      return;
    }

    if (field === "facilityId") {
      const selected = adminScopeChoices.facilities.find((choice) => choice.value === target.value);
      adminDraft.contractId = selected?.contractId || "";
      adminDraft.facilityId = selected?.facilityId || "";
    } else if (field === "productId") {
      const selected = adminScopeChoices.products.find((choice) => choice.value === target.value);
      adminDraft.contractId = selected?.contractId || "";
      adminDraft.productId = selected?.productId || "";
    } else {
      adminDraft[field] = target.value;
    }
    clearContractPermitAdministratorError(adminForm, adminErrors, target.name);
  });

  adminForm.addEventListener("submit", (event) => {
    event.preventDefault();
    if (!adminDraft) return;

    adminErrors = usersPermitAdministratorErrors(adminDraft, adminScopeChoices);
    if (Object.keys(adminErrors).length) {
      renderAdminPanelContent();
      const invalid = adminForm.querySelector('[aria-invalid="true"]');
      invalid?.focus({ preventScroll: true });
      invalid?.scrollIntoView({ block: "center" });
      return;
    }

    const contract = contracts.find((item) => item.recordId === adminDraft.contractId);
    if (!contract) return;
    const adminDetails = { ...adminDraft };
    delete adminDetails.contractId;
    const fullName = `${adminDraft.firstName.trim()} ${adminDraft.lastName.trim()}`;
    const changedAt = formatMetadataDate(new Date());
    const administrator = {
      ...adminDetails,
      id: `contract-admin-${Date.now()}`,
      firstName: adminDraft.firstName.trim(),
      lastName: adminDraft.lastName.trim(),
      email: adminDraft.email.trim(),
    };
    contract.permitAdministrators ||= [];
    contract.permitAdministrators.push(administrator);
    const details = (contract.details ||= {});
    details.lastChanged = changedAt;
    details.version = Number(details.version || 0) + 1;
    details.history ||= [];
    details.history.unshift({
      type: "Permit administrator added",
      date: changedAt.replace(" ", ", "),
      user: "Gert Bangels",
    });
    users.unshift({
      id: `permit-admin-${Date.now()}`,
      name: fullName,
      email: administrator.email,
      phone: "—",
      address: "",
      facility: "",
      scopeLabel: permitAdministratorScopeLabel(administrator),
      contract: `${contract.name} – #${contract.number}`,
      permitCount: 0,
      lastLogin: "—",
      status: "Invited",
    });

    closeAdminPanel();
    applyFilters();
    showToast("Permit administrator added", `${fullName} was added to ${contract.name}.`);
  });

  settingsButton.addEventListener("click", () => {
    if (!settingsMenu.hidden) {
      closeSettingsMenu();
      return;
    }

    settingsMenu.hidden = false;
    settingsButton.setAttribute("aria-expanded", "true");
    settingsMenuPlaceholder = document.createComment("user-settings-menu");
    settingsMenu.before(settingsMenuPlaceholder);
    document.body.append(settingsMenu);
    positionSettingsMenu();
    statusFilters[0]?.focus();
  });

  settingsMenu.addEventListener("change", (event) => {
    const target = event.target;
    if (target.matches("[data-user-status-filter]")) {
      if (target.checked) statuses.add(target.dataset.userStatusFilter);
      else statuses.delete(target.dataset.userStatusFilter);
      updateSettingsIndicator();
      applyFilters();
      return;
    }
    if (target.matches("[data-user-column]")) {
      if (target.checked) visibleColumns.add(target.dataset.userColumn);
      else visibleColumns.delete(target.dataset.userColumn);
      if (!visibleColumns.size) {
        target.checked = true;
        visibleColumns.add(target.dataset.userColumn);
      }
      updateSettingsIndicator();
      renderColumns();
    }
  });

  settingsMenu.querySelector("[data-user-settings-reset]").addEventListener("click", () => {
    query = "";
    search.value = "";
    statuses = new Set(defaultStatuses);
    statusFilters.forEach((filter) => {
      filter.checked = true;
    });
    visibleColumns = new Set(defaultVisibleColumns);
    columnFilters.forEach((filter) => {
      filter.checked = true;
    });
    updateSettingsIndicator();
    renderColumns();
    applyFilters();
  });

  settingsMenu.addEventListener("keydown", (event) => {
    if (event.key !== "Escape") return;
    closeSettingsMenu(true);
  });

  document.addEventListener("click", (event) => {
    if (settingsMenu.hidden || settings.contains(event.target) || settingsMenu.contains(event.target)) return;
    closeSettingsMenu();
  });
  window.addEventListener("resize", positionSettingsMenu);
  window.addEventListener("scroll", positionSettingsMenu, true);

  search.addEventListener("input", () => {
    query = search.value.trim().toLowerCase();
    applyFilters();
  });

  renderMore();
  search.focus({ preventScroll: true });
  observer.observe(sentinel);
}

const productTypes = ["24/7", "Office hours", "Evenings & weekends"];
const productAllocations = [
  { id: "p-3", name: "Residents", type: "24/7", maintenance: false, zoneCount: 1, administratorCount: 1, activePermits: 1, zoneIds: ["2942_1"] },
  { id: "p-2", name: "Hospital Group", type: "24/7", maintenance: false, zoneCount: 2, administratorCount: 2, activePermits: 2, zoneIds: ["2942_2", "5678_1"] },
  { id: "p-1", name: "Shopping", type: "24/7", maintenance: false, zoneCount: 3, administratorCount: 3, activePermits: 3, zoneIds: ["1234_2", "2942_3", "2942_4"] },
];
let productCreationDraft = null;
let recentlyCreatedProductId = null;

function emptyProductAdministrator() {
  return { firstName: "", lastName: "", email: "", canInviteSubadmins: true };
}

function emptyProductDraft() {
  return {
    name: "",
    type: "24/7",
    maintenance: false,
    description: "",
    supportsSms: false,
    maxPermits: "unlimited",
    maxPermitsAmount: "",
    zoneSearchQuery: "",
    mappedZoneIds: [],
    administratorSetup: "default",
    administrators: [emptyProductAdministrator()],
  };
}

function productZoneCatalog() {
  return facilityFixtures.flatMap((facility) =>
    facility.zones.map((zone) => ({
      id: zone.id,
      number: zone.number,
      name: zone.name,
      facilityName: facility.name,
      facilityNumber: facility.number,
      address: facility.address,
    })),
  );
}

function contractsSidebarMarkup(active) {
  const items = [
    { id: "contracts", label: "Contracts", href: "#/contracts", icon: '<path d="M5 2.5h9l5 5v14H5zM14 2.5v5h5M8 12h8M8 16h8" />' },
    { id: "products", label: "Products", href: "#/contracts/products", icon: '<path d="M3 6h18v4a2 2 0 0 0 0 4v4H3v-4a2 2 0 0 0 0-4zM15 6v2M15 11v2M15 16v2" />' },
    { id: "companies", label: "Companies", icon: '<path d="M3 21V8l6 3V8l6 3V4h6v17zM17 7h1M17 10h1M6 14h2M11 14h2M6 18h2M11 18h2" />' },
    { id: "contacts", label: "Contacts", icon: '<circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" />' },
  ];
  return `
    <aside class="contracts-sidebar">
      <nav class="contracts-side-nav" aria-label="Contract management">
        ${items
          .map((item) => {
            const isActive = item.id === active;
            const tag = item.href ? "a" : "div";
            return `
              <${tag} class="contracts-side-item${isActive ? " is-active" : ""}"${item.href ? ` href="${item.href}"` : ""}${isActive ? ' aria-current="page"' : ""}>
                <svg class="contracts-side-icon" viewBox="0 0 24 24" aria-hidden="true">${item.icon}</svg>
                <span>${item.label}</span>
              </${tag}>
            `;
          })
          .join("")}
      </nav>
    </aside>
  `;
}

function productRowMarkup(product) {
  return `
    <tr class="product-row${product.id === recentlyCreatedProductId ? " permit-row-new" : ""}" data-product-id="${escapeHtml(product.id)}">
      <td title="${escapeHtml(product.name)}">
        <span class="product-name-copy">
          <span>${escapeHtml(product.name)}</span>
          ${product.maintenance ? '<span class="status-badge status-maintenance">Maintenance</span>' : ""}
        </span>
      </td>
      <td>${escapeHtml(product.type)}</td>
      <td>${product.zoneCount}</td>
      <td>${product.administratorCount}</td>
      <td>${product.activePermits}</td>
    </tr>
  `;
}

function productsMarkup() {
  const createdProduct = productAllocations.find((product) => product.id === recentlyCreatedProductId);
  return `
    ${headerMarkup()}
    <div class="contracts-workspace">
      ${contractsSidebarMarkup("products")}
      <main class="contracts-main">
        <section class="permits-card" aria-labelledby="products-title">
          <div class="card-heading">
            <span class="icon-box icon-box-large"><img src="assets/icon-card.svg" alt="" /></span>
            <h1 id="products-title">Products</h1>
            <div class="table-actions">
              <label class="search-shell">
                <span class="search-field">
                  <img src="assets/icon-search.svg" alt="" />
                  <input id="product-search" type="search" placeholder="Product allocation name" autocomplete="off" />
                </span>
              </label>
              <button class="outline-button table-settings-button" type="button" aria-label="Table settings" disabled>
                <img src="assets/sliders(regular-fa).svg" alt="" />
              </button>
              <button class="add-button" type="button" aria-label="Add product">
                <img src="assets/icon-add.svg" alt="" />
              </button>
            </div>
          </div>
          <div class="table-scroll">
            <table class="permit-table products-table">
              <colgroup>
                <col class="product-name-column" />
                <col class="product-type-column" />
                <col class="product-count-column" />
                <col class="product-count-column" />
                <col class="product-count-column" />
              </colgroup>
              <thead>
                <tr>
                  <th scope="col">Name</th>
                  <th scope="col">Type</th>
                  <th scope="col"># Zones</th>
                  <th scope="col"># Administrators</th>
                  <th scope="col"># Active Permits</th>
                </tr>
              </thead>
              <tbody id="products-table-body"></tbody>
            </table>
            <p class="contracts-no-results" hidden>No products match your search.</p>
          </div>
        </section>
      </main>
    </div>
    ${createdProduct ? toastMarkup("Product created", `Successfully created '${createdProduct.name}'.`) : ""}
  `;
}

function bindProductsOverview() {
  const search = document.querySelector("#product-search");
  const body = document.querySelector("#products-table-body");
  const noResults = document.querySelector(".contracts-no-results");

  const renderProducts = () => {
    const query = search.value.trim().toLowerCase();
    const filtered = productAllocations.filter((product) => product.name.toLowerCase().includes(query));
    body.innerHTML = filtered.map(productRowMarkup).join("");
    noResults.hidden = filtered.length > 0;
  };

  search.addEventListener("input", renderProducts);
  document.querySelector(".contracts-main .add-button").addEventListener("click", () => {
    productCreationDraft = emptyProductDraft();
    window.location.hash = "/contracts/products/new";
  });
  renderProducts();
  bindToast();
  search.focus({ preventScroll: true });
  recentlyCreatedProductId = null;
}

function productFieldError(name, errors) {
  return errors[name] ? `<span class="contract-create-error" id="product-field-${name}-error">${escapeHtml(errors[name])}</span>` : "";
}

function productFieldAria(name, errors) {
  return `aria-invalid="${Boolean(errors[name])}"${errors[name] ? ` aria-describedby="product-field-${name}-error"` : ""}`;
}

function productGeneralFormMarkup(draft, errors = {}) {
  const fixed = draft.maxPermits === "fixed";
  return `
    ${sectionDividerMarkup("PRODUCT IDENTIFIER", { className: "section-divider--create" })}
    <div class="product-create-identifier">
      <div class="contract-create-field${errors.name ? " has-error" : ""}" data-product-field="name">
        <label for="product-field-name">Product name</label>
        <input id="product-field-name" class="form-control" name="name" type="text" placeholder="E.g. 'Employees Cegeka'" value="${escapeHtml(draft.name)}" required ${productFieldAria("name", errors)} />
        ${productFieldError("name", errors)}
      </div>
      <div class="contract-create-field">
        <label for="product-field-type">Product type</label>
        ${selectControlMarkup(`<select id="product-field-type" class="form-control" name="type">${productTypes.map((type) => `<option value="${escapeHtml(type)}"${type === draft.type ? " selected" : ""}>${escapeHtml(type)}</option>`).join("")}</select>`)}
      </div>
    </div>
    <div class="contract-create-field">
      <label for="product-field-description">Description (optional)</label>
      <textarea id="product-field-description" class="form-control contract-create-description" name="description" placeholder="Description of the product allocation">${escapeHtml(draft.description)}</textarea>
    </div>
    ${sectionDividerMarkup("PRODUCT PURPOSE", { className: "section-divider--create" })}
    <label class="product-checkbox-card">
      <input type="checkbox" name="maintenance"${draft.maintenance ? " checked" : ""} />
      <span><strong>Maintenance product</strong><small>Use this product for maintenance permits. It can use the same zones as a standard product.</small></span>
    </label>
    ${sectionDividerMarkup("SMS COMMUNICATION", { className: "section-divider--create" })}
    <label class="product-checkbox-card">
      <input type="checkbox" name="supportsSms"${draft.supportsSms ? " checked" : ""} />
      <span><strong>Product supports SMS communication</strong><small>On issuance, the permit administrator can choose to use a phone number over an e-mail address</small></span>
    </label>
    ${sectionDividerMarkup("MAX PERMITS AT THE SAME TIME", { className: "section-divider--create" })}
    <div class="product-radio-list" role="radiogroup" aria-label="Max permits at the same time">
      <label class="contract-responsible-option"><input type="radio" name="maxPermits" value="unlimited"${fixed ? "" : " checked"} />Unlimited</label>
      <label class="contract-responsible-option"><input type="radio" name="maxPermits" value="fixed"${fixed ? " checked" : ""} />Fixed</label>
    </div>
    ${
      fixed
        ? `
          <div class="contract-create-field product-create-max-amount${errors.maxPermitsAmount ? " has-error" : ""}" data-product-field="maxPermitsAmount">
            <label for="product-field-maxPermitsAmount">Maximum amount of permits</label>
            <div class="contract-number-input contract-addon-input">
              <input id="product-field-maxPermitsAmount" name="maxPermitsAmount" type="number" min="1" placeholder="E.g. '20'" value="${escapeHtml(draft.maxPermitsAmount)}" ${productFieldAria("maxPermitsAmount", errors)} />
              <span>permits</span>
            </div>
            ${productFieldError("maxPermitsAmount", errors)}
          </div>
        `
        : ""
    }
  `;
}

function productZoneResultMarkup(zone, query, isMapped) {
  return `
    <button class="contract-facility-result product-zone-result${isMapped ? " is-mapped" : ""}" type="button" data-zone-id="${escapeHtml(zone.id)}"${isMapped ? " disabled" : ""}>
      <span class="contract-facility-result-copy">
        <strong>${highlightFacilityMatch(zone.name, query)} – #${highlightFacilityMatch(zone.number, query)}</strong>
        <small>${highlightFacilityMatch(zone.facilityName, query)} – #${highlightFacilityMatch(zone.facilityNumber, query)} – ${highlightFacilityMatch(zone.address, query)}</small>
      </span>
      <span class="contract-facility-result-action"><img src="assets/arrow-right-to-line (fa-regular).svg" alt="" /></span>
    </button>
  `;
}

function productMappedZonesMarkup(draft) {
  const zones = productZoneCatalog().filter((zone) => draft.mappedZoneIds.includes(zone.id));
  if (!zones.length) {
    return `
      <div class="contract-facility-mapped-list is-empty">
        <div class="contract-facility-map-empty">
          <span class="contract-facility-map-icon" aria-hidden="true">
            <svg viewBox="0 0 48 48"><path d="M12 12h10M26 12h10M12 16v8M36 16v8M12 28v8M36 28v8M16 36h5M27 36h9M22 10v12M26 18l-4 4-4-4M22 22h12M30 18l4 4-4 4" /></svg>
          </span>
          <strong>MAP ZONES</strong>
        </div>
      </div>
    `;
  }
  return `
    <div class="contract-facility-mapped-heading"><span>MAPPED ZONES</span><i></i></div>
    <div class="contract-facility-mapped-list">
      ${zones
        .map(
          (zone) => `
            <article class="contract-mapped-facility product-mapped-zone">
              <button class="contract-mapped-facility-move" type="button" data-unmap-zone="${escapeHtml(zone.id)}" aria-label="Move ${escapeHtml(zone.name)} back to search" title="Move back">
                <img src="assets/arrow-left-to-line(fa-regular).svg" alt="" />
              </button>
              <span class="product-mapped-zone-copy">
                <strong>${escapeHtml(zone.name)} – #${escapeHtml(zone.number)}</strong>
                <small>${escapeHtml(zone.facilityName)} – #${escapeHtml(zone.facilityNumber)} – ${escapeHtml(zone.address)}</small>
              </span>
            </article>
          `,
        )
        .join("")}
    </div>
  `;
}

function productAdministratorCardMarkup(admin, index, errors, removable, extraMarkup = "") {
  const key = (field) => `admin-${index}-${field}`;
  const field = (label, name, placeholder, type = "text") => `
    <div class="contract-create-field${errors[key(name)] ? " has-error" : ""}" data-product-field="${key(name)}">
      <label for="product-field-${key(name)}">${label}</label>
      <input id="product-field-${key(name)}" class="form-control" name="${key(name)}" data-admin-index="${index}" data-admin-field="${name}" type="${type}" placeholder="${escapeHtml(placeholder)}" value="${escapeHtml(admin[name])}" ${productFieldAria(key(name), errors)} />
      ${productFieldError(key(name), errors)}
    </div>
  `;
  return `
    <article class="product-admin-card">
      ${removable ? `<button class="facility-contact-remove" type="button" data-remove-admin="${index}" aria-label="Remove administrator">×</button>` : ""}
      <div class="product-admin-grid">
        ${field("First name", "firstName", "E.g. 'John'")}
        ${field("Last name", "lastName", "E.g. 'Doe'")}
        <div class="product-admin-email">${field("E-mail address", "email", "E.g. 'john.doe@gmail.com'", "email")}</div>
      </div>
      ${extraMarkup}
      <label class="contract-editor-checkbox">
        <input type="checkbox" data-admin-index="${index}" data-admin-field="canInviteSubadmins"${admin.canInviteSubadmins ? " checked" : ""} />
        <span>Eligible to invite subadmins</span>
      </label>
    </article>
  `;
}

function productAdministratorsFormMarkup(draft, errors = {}) {
  const defaultSetup = draft.administratorSetup === "default";
  return `
    <div class="product-create-max" role="radiogroup" aria-label="Permit administrator setup">
      ${contractRadioCard("administratorSetup", "default", "Default setup", "Specified permit administrator roles can issue permits", defaultSetup)}
      ${contractRadioCard("administratorSetup", "staff", "Q-Park staff only", "Only Q-Park permit administrators can issue permits", !defaultSetup)}
    </div>
    ${
      defaultSetup
        ? `
          ${sectionDividerMarkup("ADMINISTRATORS FOR THIS PRODUCT", {
            className: "section-divider--create",
            actionMarkup: '<button class="facility-inline-action" type="button" data-add-admin><img class="circle-plus-icon" src="assets/circle-plus(fa-regular).svg" alt="" />Add Administrator</button>',
          })}
          <div class="product-admin-list">
            ${draft.administrators.map((admin, index) => productAdministratorCardMarkup(admin, index, errors, draft.administrators.length > 1)).join("")}
          </div>
        `
        : ""
    }
  `;
}

function productCreationMarkup(step) {
  const draft = productCreationDraft;
  const title = step === 1 ? "New product" : `New product (${escapeHtml(draft.name)})`;
  const footerButton = (label, attributes = "") => `
    <footer class="contract-create-footer">
      <button class="contract-create-next" ${attributes}>
        <span>${label}</span><span class="contract-create-chevron" aria-hidden="true">›</span>
      </button>
    </footer>
  `;
  const body =
    step === 1
      ? `
        <main class="contract-create-main">
          <div class="contract-create-content">
            <span class="contract-create-tab">General</span>
            <form id="product-create-form" class="contract-create-form" novalidate>${productGeneralFormMarkup(draft)}</form>
          </div>
        </main>
        ${footerButton("Next step – Zone mapping", 'type="submit" form="product-create-form"')}
      `
      : step === 2
      ? `
        <main class="contract-facility-workspace">
          <section class="contract-facility-search-pane" aria-label="Zone mapping">
            <div class="contract-facility-pane-heading"><span class="contract-create-tab">Zone mapping</span></div>
            <div class="contract-facility-search-card">
              <label for="product-zone-search">Search zone</label>
              <div class="contract-facility-search">
                <img src="assets/icon-search.svg" alt="" />
                <input id="product-zone-search" type="search" value="${escapeHtml(draft.zoneSearchQuery)}" placeholder="Zone name or id" autocomplete="off" />
              </div>
              ${sectionDividerMarkup("SEARCH RESULTS", {
                className: "section-divider--search-results",
                afterTitleMarkup: ' (<span id="product-zone-result-count">0</span>)',
              })}
              <div id="product-zone-results"></div>
            </div>
          </section>
          <section class="contract-facility-map-pane" id="product-zone-map-pane" aria-label="Mapped zones">${productMappedZonesMarkup(draft)}</section>
        </main>
        ${footerButton("Next step – Permit administrators", `type="button" data-next-administrators${draft.mappedZoneIds.length ? "" : ' disabled title="Map at least one zone to continue"'}`)}
      `
      : `
        <main class="contract-create-main">
          <div class="contract-create-content">
            <span class="contract-create-tab">Permit administrators</span>
            <form id="product-admin-form" class="contract-create-form" novalidate>${productAdministratorsFormMarkup(draft)}</form>
          </div>
        </main>
        ${footerButton("Create product", 'type="submit" form="product-admin-form"')}
      `;

  return `
    ${headerMarkup()}
    <div class="contract-create-screen product-create-screen">
      <div class="contract-create-toolbar">
        <button class="back-button contract-create-back" type="button" aria-label="${["Back to products", "Back to general", "Back to zone mapping"][step - 1]}">
          <img src="assets/icon-back.svg" alt="" />
        </button>
        <h1>${title}</h1>
        <span class="contract-create-step">STEP ${step}/3</span>
      </div>
      ${body}
    </div>
  `;
}

function rerenderProductForm(form, markup, focusSelector) {
  const main = document.querySelector(".contract-create-main");
  const scrollTop = main.scrollTop;
  form.innerHTML = markup;
  main.scrollTop = scrollTop;
  if (focusSelector) form.querySelector(focusSelector)?.focus({ preventScroll: true });
}

function focusFirstProductError(form) {
  const control = form.querySelector('[aria-invalid="true"]');
  if (!control) return;
  control.focus({ preventScroll: true });
  control.closest(".contract-create-field").scrollIntoView({ block: "center" });
}

function clearProductFieldError(form, errors, name) {
  if (!errors[name]) return;
  delete errors[name];
  const field = form.querySelector(`[data-product-field="${name}"]`);
  field?.classList.remove("has-error");
  field?.querySelector(".contract-create-error")?.remove();
  const control = field?.querySelector("input");
  control?.setAttribute("aria-invalid", "false");
  control?.removeAttribute("aria-describedby");
}

function bindProductGeneral() {
  const draft = productCreationDraft;
  const form = document.querySelector("#product-create-form");
  let errors = {};

  form.addEventListener("input", (event) => {
    const target = event.target;
    if (!["name", "description", "maxPermitsAmount"].includes(target.name)) return;
    draft[target.name] = target.value;
    if (target.value.trim()) clearProductFieldError(form, errors, target.name);
  });

  form.addEventListener("change", (event) => {
    const target = event.target;
    if (target.name === "type") draft.type = target.value;
    if (target.name === "maintenance") draft.maintenance = target.checked;
    if (target.name === "supportsSms") draft.supportsSms = target.checked;
    if (target.name === "maxPermits") {
      draft.maxPermits = target.value;
      delete errors.maxPermitsAmount;
      rerenderProductForm(form, productGeneralFormMarkup(draft, errors), `[name="maxPermits"][value="${target.value}"]`);
    }
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    errors = {};
    if (!draft.name.trim()) errors.name = "Mandatory field";
    if (draft.maxPermits === "fixed") {
      const amount = Number(draft.maxPermitsAmount);
      if (!String(draft.maxPermitsAmount).trim()) errors.maxPermitsAmount = "Mandatory field";
      else if (!Number.isInteger(amount) || amount < 1) errors.maxPermitsAmount = "Enter a whole number of at least 1";
    }
    if (Object.keys(errors).length) {
      rerenderProductForm(form, productGeneralFormMarkup(draft, errors));
      focusFirstProductError(form);
      return;
    }
    draft.name = draft.name.trim();
    window.location.hash = "/contracts/products/new/zones";
  });

  form.querySelector("#product-field-name").focus({ preventScroll: true });
}

function bindProductZones() {
  const draft = productCreationDraft;
  const search = document.querySelector("#product-zone-search");
  const results = document.querySelector("#product-zone-results");
  const count = document.querySelector("#product-zone-result-count");
  const mapPane = document.querySelector("#product-zone-map-pane");
  const next = document.querySelector("[data-next-administrators]");

  const renderResults = () => {
    const query = draft.zoneSearchQuery.trim().toLowerCase();
    const matches = query
      ? productZoneCatalog().filter((zone) =>
          `${zone.name} ${zone.number} ${zone.facilityName} ${zone.facilityNumber} ${zone.address}`.toLowerCase().includes(query),
        )
      : [];
    count.textContent = matches.length;
    results.innerHTML = matches.length
      ? `<div class="product-zone-result-list">${matches.map((zone) => productZoneResultMarkup(zone, draft.zoneSearchQuery, draft.mappedZoneIds.includes(zone.id))).join("")}</div>`
      : `
        <div class="contract-facility-empty">
          <img class="contract-facility-empty-illustration" src="assets/no-results.svg" alt="" />
          <span><strong>No results</strong><small>${query ? "No zones match your search query." : "Enter a search query to get results."}</small></span>
        </div>
      `;
  };

  const renderMapped = () => {
    mapPane.innerHTML = productMappedZonesMarkup(draft);
    const hasZones = draft.mappedZoneIds.length > 0;
    next.disabled = !hasZones;
    if (hasZones) next.removeAttribute("title");
    else next.title = "Map at least one zone to continue";
  };

  search.addEventListener("input", () => {
    draft.zoneSearchQuery = search.value;
    renderResults();
  });

  results.addEventListener("click", (event) => {
    const button = event.target.closest("[data-zone-id]");
    if (!button || draft.mappedZoneIds.includes(button.dataset.zoneId)) return;
    draft.mappedZoneIds.push(button.dataset.zoneId);
    renderResults();
    renderMapped();
  });

  mapPane.addEventListener("click", (event) => {
    const button = event.target.closest("[data-unmap-zone]");
    if (!button) return;
    draft.mappedZoneIds = draft.mappedZoneIds.filter((id) => id !== button.dataset.unmapZone);
    renderResults();
    renderMapped();
  });

  next.addEventListener("click", () => {
    if (draft.mappedZoneIds.length) window.location.hash = "/contracts/products/new/administrators";
  });

  renderResults();
  search.focus({ preventScroll: true });
}

function productAdministratorErrors(draft) {
  const errors = {};
  if (draft.administratorSetup !== "default") return errors;
  draft.administrators.forEach((admin, index) => {
    if (!admin.firstName.trim()) errors[`admin-${index}-firstName`] = "Mandatory field";
    if (!admin.lastName.trim()) errors[`admin-${index}-lastName`] = "Mandatory field";
    if (!admin.email.trim()) errors[`admin-${index}-email`] = "Mandatory field";
    else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(admin.email.trim())) errors[`admin-${index}-email`] = "Enter a valid e-mail address";
  });
  return errors;
}

function bindProductAdministrators() {
  const draft = productCreationDraft;
  const form = document.querySelector("#product-admin-form");
  let errors = {};
  const rerender = (focusSelector) => rerenderProductForm(form, productAdministratorsFormMarkup(draft, errors), focusSelector);

  form.addEventListener("input", (event) => {
    const target = event.target;
    if (!target.dataset.adminField || target.type === "checkbox") return;
    draft.administrators[Number(target.dataset.adminIndex)][target.dataset.adminField] = target.value;
    if (target.value.trim()) clearProductFieldError(form, errors, target.name);
  });

  form.addEventListener("change", (event) => {
    const target = event.target;
    if (target.dataset.adminField === "canInviteSubadmins") {
      draft.administrators[Number(target.dataset.adminIndex)].canInviteSubadmins = target.checked;
    } else if (target.name === "administratorSetup") {
      draft.administratorSetup = target.value;
      errors = {};
      rerender(`[name="administratorSetup"][value="${target.value}"]`);
    }
  });

  form.addEventListener("click", (event) => {
    if (event.target.closest("[data-add-admin]")) {
      draft.administrators.push(emptyProductAdministrator());
      errors = {};
      const index = draft.administrators.length - 1;
      rerender(`[name="admin-${index}-firstName"]`);
      form.querySelector(`[name="admin-${index}-firstName"]`)?.closest(".product-admin-card").scrollIntoView({ block: "nearest" });
      return;
    }
    const remove = event.target.closest("[data-remove-admin]");
    if (remove) {
      draft.administrators.splice(Number(remove.dataset.removeAdmin), 1);
      errors = {};
      rerender();
    }
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();
    errors = productAdministratorErrors(draft);
    if (Object.keys(errors).length) {
      rerender();
      focusFirstProductError(form);
      return;
    }
    const product = {
      id: `p-${Date.now()}`,
      name: draft.name,
      type: draft.type,
      maintenance: draft.maintenance,
      description: draft.description.trim(),
      supportsSms: draft.supportsSms,
      maxPermits: draft.maxPermits === "fixed" ? Number(draft.maxPermitsAmount) : null,
      zoneIds: [...draft.mappedZoneIds],
      zoneCount: draft.mappedZoneIds.length,
      administratorSetup: draft.administratorSetup,
      administrators: draft.administratorSetup === "default" ? draft.administrators.map((admin) => ({ ...admin, email: admin.email.trim() })) : [],
      administratorCount: draft.administratorSetup === "default" ? draft.administrators.length : 0,
      activePermits: 0,
    };
    productAllocations.unshift(product);
    let permitProductId;
    do permitProductId = String(randomInt(1000, 9999));
    while (products.some((item) => item.id === permitProductId));
    products.push({ id: permitProductId, name: product.name, supportsSms: product.supportsSms });
    recentlyCreatedProductId = product.id;
    productCreationDraft = null;
    window.location.hash = "/contracts/products";
  });

  if (draft.administratorSetup === "default") form.querySelector('[name="admin-0-firstName"]')?.focus({ preventScroll: true });
}

function bindProductCreation(step) {
  document.querySelector(".contract-create-back").addEventListener("click", () => {
    if (step === 1) productCreationDraft = null;
    window.location.hash = ["/contracts/products", "/contracts/products/new", "/contracts/products/new/zones"][step - 1];
  });
  [bindProductGeneral, bindProductZones, bindProductAdministrators][step - 1]();
}

function bindOverview() {
  const body = document.querySelector(".permit-table tbody");
  const scroller = document.querySelector(".table-scroll");
  const sentinel = document.querySelector(".load-sentinel");
  const search = document.querySelector("#permit-search");
  const noResults = document.querySelector(".no-results");
  const batchSize = 30;
  let query = "";
  let rendered = 0;

  const matches = (permit) =>
    !query || `${permit.plate} ${permit.id}`.toLowerCase().includes(query);

  function renderMore() {
    // Simulated backend: fetch another page when the local list is exhausted
    if (!query && rendered >= permits.length) generatePermits(batchSize);

    let html = "";
    let added = 0;
    while (rendered < permits.length && added < batchSize) {
      const permit = permits[rendered];
      rendered += 1;
      if (!matches(permit)) continue;
      html += permitRowMarkup(permit);
      added += 1;
    }
    body.insertAdjacentHTML("beforeend", html);
    noResults.hidden = body.children.length > 0;
  }

  const observer = new IntersectionObserver(
    (entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        renderMore();
        requestAnimationFrame(() => {
          observer.unobserve(sentinel);
          observer.observe(sentinel);
        });
      }
    },
    { root: scroller, rootMargin: "200px" },
  );

  function openRow(row) {
    window.location.hash = `/permits/${row.dataset.permitId}`;
  }

  document.querySelector(".add-button").addEventListener("click", () => {
    window.location.hash = "/permits/new";
  });

  body.addEventListener("click", (event) => {
    const row = event.target.closest(".permit-row");
    if (row) openRow(row);
  });

  body.addEventListener("keydown", (event) => {
    const row = event.target.closest(".permit-row");
    if (row && (event.key === "Enter" || event.key === " ")) {
      event.preventDefault();
      openRow(row);
    }
  });

  search.addEventListener("input", () => {
    query = search.value.trim().toLowerCase();
    body.innerHTML = "";
    rendered = 0;
    renderMore();
    scroller.scrollTop = 0;
  });

  bindToast();
  renderMore();
  search.focus({ preventScroll: true });
  observer.observe(sentinel);
  recentlyIssuedPermitId = null;
}

function formatDate(value) {
  if (!value) return "";
  const [year, month, day] = value.split("-");
  return `${day}/${month}/${year}`;
}

function bindIssueForm() {
  const form = document.querySelector("#issue-permit-form");
  const plateInput = document.querySelector("#number-plate");
  const productPicker = document.querySelector(".product-picker");
  const productInput = document.querySelector("#product");
  const productSearch = document.querySelector("#product-search");
  const productDropdown = document.querySelector(".product-dropdown");
  const productOptions = [...document.querySelectorAll(".product-option")];
  const productNoResults = document.querySelector(".product-no-results");
  const phoneField = document.querySelector("#sms-phone-field");
  const emailInput = document.querySelector("#email-address");
  const phoneInput = document.querySelector("#phone-number");
  const vehicleInformation = document.querySelector("#vehicle-information");
  const validityFields = document.querySelector("#validity-period-fields");
  const validityRadios = [...document.querySelectorAll('input[name="validity"]')];
  let selectedProductSupportsSms = false;

  function setSmsAvailability(supported) {
    selectedProductSupportsSms = supported;
    phoneField.hidden = !supported;
  }

  setSmsAvailability(false);

  function closeProductDropdown() {
    productDropdown.hidden = true;
    productInput.setAttribute("aria-expanded", "false");
  }

  function openProductDropdown() {
    productDropdown.hidden = false;
    productInput.setAttribute("aria-expanded", "true");
    productSearch.focus();
  }

  function filterProducts() {
    const query = productSearch.value.trim().toLowerCase();
    let visibleCount = 0;

    productOptions.forEach((option) => {
      const visible = `${option.dataset.productName} ${option.dataset.productId}`.toLowerCase().includes(query);
      option.hidden = !visible;
      if (visible) visibleCount += 1;
    });

    productNoResults.hidden = visibleCount > 0;
  }

  productInput.addEventListener("click", openProductDropdown);
  productInput.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " " || event.key === "ArrowDown") {
      event.preventDefault();
      openProductDropdown();
    }
  });

  productSearch.addEventListener("input", filterProducts);
  productSearch.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      closeProductDropdown();
      productInput.focus();
    }
  });

  productOptions.forEach((option) => {
    option.addEventListener("click", () => {
      productInput.value = option.dataset.productName;
      productInput.dataset.productId = option.dataset.productId;
      setSmsAvailability(option.dataset.supportsSms === "true");
      productOptions.forEach((productOption) => {
        productOption.setAttribute("aria-selected", String(productOption === option));
      });
      closeProductDropdown();
      productInput.focus();
    });
  });

  form.addEventListener("click", (event) => {
    if (!productPicker.contains(event.target)) closeProductDropdown();
  });

  document.querySelector(".back-button").addEventListener("click", () => {
    window.location.hash = "/permits";
  });

  plateInput.addEventListener("input", () => {
    plateInput.value = plateInput.value.toUpperCase();
    vehicleInformation.hidden = plateInput.value.length < 2;
    if (!vehicleInformation.hidden) {
      vehicleInformation.textContent = vehicleLabel(lookupDmrVehicle(plateInput.value));
    }
  });

  validityRadios.forEach((radio) => {
    radio.addEventListener("change", () => {
      syncRadioCards(form);

      const periodSelected = radio.value === "period" && radio.checked;
      validityFields.hidden = !periodSelected;
      document.querySelector("#validity-start").required = periodSelected;
      document.querySelector("#validity-end").required = periodSelected;
    });
  });

  form.addEventListener("submit", (event) => {
    event.preventDefault();

    const validity = form.querySelector('input[name="validity"]:checked').value;
    const startInput = document.querySelector("#validity-start");
    const endInput = document.querySelector("#validity-end");
    endInput.setCustomValidity(
      validity === "period" && startInput.value && endInput.value && endInput.value < startInput.value
        ? "Validity end must be on or after the start date."
        : "",
    );

    if (!productInput.dataset.productId) {
      openProductDropdown();
      productSearch.setCustomValidity("Select a product from the list.");
      productSearch.reportValidity();
      productSearch.setCustomValidity("");
      return;
    }

    if (!form.reportValidity()) return;

    const plate = plateInput.value.trim().toUpperCase();
    const periodSelected = validity === "period";
    const now = new Date();
    const today = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    const validityStart = periodSelected ? formatDate(startInput.value) : formatDate(today);
    const validityEnd = periodSelected ? formatDate(endInput.value) : "";
    const startsLater = periodSelected && startInput.value > today;
    const nextId = randomId();
    const product = form.elements.namedItem("product").value;
    const productId = productInput.dataset.productId;
    const email = emailInput.value.trim();
    const phoneNumber = selectedProductSupportsSms ? phoneInput.value.trim() : "";

    permits.unshift({
      id: nextId,
      plate,
      product,
      confirmation: email,
      email,
      phoneNumber,
      validityStart,
      validityEnd,
      productId,
      supportsSms: selectedProductSupportsSms,
      status: startsLater ? "Scheduled" : "Active",
      note: form.elements.namedItem("note").value.trim(),
      vehicle: lookupDmrVehicle(plate),
      createdOn: formatMetadataDate(now),
      lastChanged: formatMetadataDate(now),
      issuer: "Gert Bangels",
    });

    recentlyIssuedPermitId = nextId;
    window.location.hash = "/permits";
  });
}

function bindDetail() {
  const backButton = document.querySelector(".back-button");
  const editButton = document.querySelector(".edit-button");
  const panelComponent = document.querySelector(".slide-panel-component");
  const editForm = document.querySelector("#edit-permit-form");
  const permit = permits.find((item) => item.id === selectedPermitId());
  let closeTimer;

  bindToast();
  recentlyModifiedPermitId = null;

  backButton.addEventListener("click", () => {
    window.location.hash = "/permits";
  });

  function openPanel() {
    window.clearTimeout(closeTimer);
    panelComponent.hidden = false;
    document.body.classList.add("panel-open");
    requestAnimationFrame(() => panelComponent.classList.add("is-open"));
    panelComponent.querySelector(".panel-close").focus();
  }

  function closePanel() {
    if (!panelComponent.classList.contains("is-open")) return;
    panelComponent.classList.remove("is-open");
    closeTimer = window.setTimeout(() => {
      panelComponent.hidden = true;
      document.body.classList.remove("panel-open");
      editButton.focus();
    }, 250);
  }

  editButton.addEventListener("click", openPanel);
  panelComponent.querySelector(".panel-close").addEventListener("click", closePanel);
  panelComponent.querySelector(".panel-cancel").addEventListener("click", closePanel);
  panelComponent.querySelector(".panel-backdrop").addEventListener("click", closePanel);
  panelComponent.addEventListener("keydown", (event) => {
    if (event.key === "Escape") {
      event.preventDefault();
      closePanel();
      return;
    }

    if (event.key === "Tab") {
      const focusableElements = [
        ...panelComponent.querySelectorAll(
          'button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled)',
        ),
      ];
      const firstElement = focusableElements[0];
      const lastElement = focusableElements[focusableElements.length - 1];
      if (event.shiftKey && document.activeElement === firstElement) {
        event.preventDefault();
        lastElement.focus();
      } else if (!event.shiftKey && document.activeElement === lastElement) {
        event.preventDefault();
        firstElement.focus();
      }
    }
  });

  const emailInput = document.querySelector("#edit-email-address");
  const phoneInput = document.querySelector("#edit-phone-number");

  const plateInput = document.querySelector("#edit-number-plate");
  const vehicleHelp = panelComponent.querySelector(".field-help");
  plateInput.addEventListener("input", () => {
    plateInput.value = plateInput.value.toUpperCase();
    vehicleHelp.textContent = plateInput.value.length >= 2 ? vehicleLabel(lookupDmrVehicle(plateInput.value)) : "";
  });

  editForm.addEventListener("submit", (event) => {
    event.preventDefault();
    const validityEndInput = document.querySelector("#edit-validity-end");
    const validityStartInput = document.querySelector("#edit-validity-start");
    const validityStart = validityStartInput.value;
    validityEndInput.setCustomValidity(
      validityEndInput.value && validityStart && validityEndInput.value < validityStart
        ? "Validity end must be on or after the start date."
        : "",
    );

    if (!editForm.reportValidity()) return;

    const today = todayInputValue();
    const validityEnd = validityEndInput.value;

    const updatedPlate = plateInput.value.trim().toUpperCase();
    if (updatedPlate !== permit.plate) permit.vehicle = lookupDmrVehicle(updatedPlate);
    permit.plate = updatedPlate;
    if (!validityStartInput.disabled) permit.validityStart = formatDate(validityStart);
    permit.validityEnd = validityEnd ? formatDate(validityEnd) : "";
    permit.email = emailInput.value.trim();
    permit.confirmation = permit.email;
    if (phoneInput) permit.phoneNumber = phoneInput.value.trim();
    permit.note = document.querySelector("#edit-permit-note").value.trim();
    permit.lastChanged = formatMetadataDate(new Date());
    permit.status =
      validityEnd && validityEnd < today
        ? "Expired"
        : dateInputValue(permit.validityStart) > today
          ? "Scheduled"
          : "Active";

    document.body.classList.remove("panel-open");
    recentlyModifiedPermitId = permit.id;
    render();
    document.querySelector(".edit-button").focus();
  });

  document.querySelectorAll(".tab-button").forEach((button) => {
    button.addEventListener("click", () => {
      document.querySelectorAll(".tab-button").forEach((tab) => {
        const selected = tab === button;
        tab.classList.toggle("active", selected);
        tab.setAttribute("aria-selected", String(selected));
      });

      document.querySelector(".tab-content").setAttribute("aria-label", button.dataset.tab);
    });
  });
}

function render() {
  if (window.location.hash === "#/contracts/products") {
    app.innerHTML = productsMarkup();
    bindProductsOverview();
    window.scrollTo(0, 0);
    return;
  }

  const productStep = ["#/contracts/products/new", "#/contracts/products/new/zones", "#/contracts/products/new/administrators"].indexOf(window.location.hash) + 1;
  if (productStep) {
    if (productStep === 1) productCreationDraft ||= emptyProductDraft();
    if (!productCreationDraft || (productStep > 1 && !productCreationDraft.name)) {
      window.location.hash = productCreationDraft ? "/contracts/products/new" : "/contracts/products";
      return;
    }
    if (productStep === 3 && !productCreationDraft.mappedZoneIds.length) {
      window.location.hash = "/contracts/products/new/zones";
      return;
    }
    app.innerHTML = productCreationMarkup(productStep);
    bindProductCreation(productStep);
    window.scrollTo(0, 0);
    return;
  }

  if (window.location.hash === "#/contracts/new") {
    contractCreationDraft ||= emptyContractDraft();
    app.innerHTML = contractCreationMarkup(1);
    bindContractCreation(1);
    window.scrollTo(0, 0);
    return;
  }

  if (window.location.hash === "#/contracts/new/facilities") {
    if (!contractCreationDraft) {
      window.location.hash = "/contracts";
      return;
    }
    app.innerHTML = contractCreationMarkup(2);
    bindContractCreation(2);
    window.scrollTo(0, 0);
    return;
  }

  if (window.location.hash === "#/contracts/new/policy") {
    if (!contractCreationDraft) {
      window.location.hash = "/contracts";
      return;
    }
    if (!contractCreationDraft.mappedFacilities.length) {
      window.location.hash = "/contracts/new/facilities";
      return;
    }
    contractCreationDraft.policy ||= emptyPolicyDraft();
    app.innerHTML = contractCreationMarkup(3);
    bindContractCreation(3);
    window.scrollTo(0, 0);
    return;
  }

  if (window.location.hash === "#/contracts/new/cancellation") {
    if (!contractCreationDraft) {
      window.location.hash = "/contracts";
      return;
    }
    if (!contractCreationDraft.mappedFacilities.length) {
      window.location.hash = "/contracts/new/facilities";
      return;
    }
    contractCreationDraft.policy ||= emptyPolicyDraft();
    contractCreationDraft.cancellation ||= emptyCancellationDraft();
    app.innerHTML = contractCreationMarkup(4);
    bindContractCreation(4);
    window.scrollTo(0, 0);
    return;
  }

  const contractId = selectedContractId();
  const contract = contracts.find((item) => item.recordId === contractId);

  if (contractId && contract) {
    app.innerHTML = contractDetailMarkup(contract);
    bindContractDetail(contract);
    window.scrollTo(0, 0);
    return;
  }

  if (contractId) {
    window.location.hash = "/contracts";
    return;
  }

  if (window.location.hash === "#/users" || window.location.hash.startsWith("#/users/")) {
    const userType = selectedUserType();
    if (!userType) {
      window.location.hash = "/users";
      return;
    }
    app.innerHTML = usersMarkup(userType);
    bindUsers(userType);
    window.scrollTo(0, 0);
    return;
  }

  if (window.location.hash === "#/contracts") {
    app.innerHTML = contractsMarkup();
    bindContractsOverview();
    window.scrollTo(0, 0);
    return;
  }

  if (window.location.hash === "#/permits/new") {
    app.innerHTML = issueMarkup();
    bindIssueForm();
    window.scrollTo(0, 0);
    return;
  }

  const id = selectedPermitId();
  const permit = permits.find((item) => item.id === id);

  if (id && permit) {
    app.innerHTML = detailMarkup(permit);
    bindDetail();
    window.scrollTo(0, 0);
    return;
  }

  if (id) {
    window.location.hash = "/permits";
    return;
  }

  app.innerHTML = listMarkup();
  bindOverview();
}

window.addEventListener("hashchange", render);
render();
