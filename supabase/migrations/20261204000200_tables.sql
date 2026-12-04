-- Tables of the Multi-Branch Business Database (business_schema.pdf sections 1-37).
-- Foreign keys are added in the next migration, after every table exists.

-- company: Master record of the business: legal name, tax number (GSTIN), address and currency.
CREATE TABLE company (
    company_id BIGSERIAL PRIMARY KEY,
    company_code VARCHAR(20) NOT NULL UNIQUE,
    company_name VARCHAR(200) NOT NULL,
    legal_name VARCHAR(200),
    tax_number VARCHAR(30),
    pan_number VARCHAR(20),
    cin_number VARCHAR(30),
    address_line1 VARCHAR(200),
    address_line2 VARCHAR(200),
    city VARCHAR(100),
    state VARCHAR(100),
    state_code VARCHAR(5),
    country VARCHAR(100) DEFAULT 'India',
    pincode VARCHAR(15),
    phone VARCHAR(20),
    email VARCHAR(150),
    website VARCHAR(150),
    currency_code CHAR(3) NOT NULL DEFAULT 'INR',
    fy_start_month SMALLINT NOT NULL DEFAULT 4 CHECK (fy_start_month BETWEEN 1 AND 12),
    logo_url TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- financial_year: Accounting years. Every transaction is tagged with its year so numbering restarts each year.
CREATE TABLE financial_year (
    fy_id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL,
    fy_name VARCHAR(20) NOT NULL,
    start_date DATE NOT NULL,
    end_date DATE NOT NULL,
    is_closed BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE (company_id, fy_name),
    CHECK (end_date > start_date)
);

-- branch: Each location of the company. All transactions carry branch_id, so every report can be run per branch or combined.
CREATE TABLE branch (
    branch_id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL,
    branch_code VARCHAR(20) NOT NULL,
    branch_name VARCHAR(150) NOT NULL,
    is_head_office BOOLEAN NOT NULL DEFAULT FALSE,
    tax_number VARCHAR(30),
    address_line1 VARCHAR(200),
    address_line2 VARCHAR(200),
    city VARCHAR(100),
    district VARCHAR(100),
    state VARCHAR(100),
    state_code VARCHAR(5),
    country VARCHAR(100) DEFAULT 'India',
    pincode VARCHAR(15),
    latitude NUMERIC(10,7),
    longitude NUMERIC(10,7),
    phone VARCHAR(20),
    email VARCHAR(150),
    manager_name VARCHAR(150),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (company_id, branch_code)
);

-- document_series: Automatic numbering per branch, year and document type (e.g. CHN/SI/26-27/0001).
CREATE TABLE document_series (
    series_id BIGSERIAL PRIMARY KEY,
    branch_id BIGINT NOT NULL,
    fy_id BIGINT NOT NULL,
    doc_type VARCHAR(30) NOT NULL,
    prefix VARCHAR(30) NOT NULL,
    next_number INTEGER NOT NULL DEFAULT 1,
    pad_length SMALLINT NOT NULL DEFAULT 5,
    UNIQUE (branch_id, fy_id, doc_type)
);

-- account_group: Ledger groups such as Capital Account, Indirect Expenses, Indirect Income, Sundry Debtors.
CREATE TABLE account_group (
    group_id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL,
    group_name VARCHAR(100) NOT NULL,
    parent_group_id BIGINT,
    nature nature_enum NOT NULL,
    is_system BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE (company_id, group_name)
);

-- ledger: Every account: expenses (Rent, Staff Welfare), income (Bank Interest), capital, cash per branch, bank accounts, customers, suppliers, taxes, salary.
CREATE TABLE ledger (
    ledger_id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL,
    group_id BIGINT NOT NULL,
    ledger_code VARCHAR(30),
    ledger_name VARCHAR(150) NOT NULL,
    ledger_type ledger_type_enum NOT NULL,
    branch_id BIGINT,
    bank_name VARCHAR(150),
    account_number VARCHAR(40),
    ifsc_code VARCHAR(20),
    bank_branch VARCHAR(150),
    opening_balance NUMERIC(18,2) NOT NULL DEFAULT 0,
    opening_dr_cr CHAR(1) NOT NULL DEFAULT 'D' CHECK (opening_dr_cr IN ('D','C')),
    description TEXT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (company_id, ledger_name)
);

-- cost_category: Ways of slicing cost: Branches, Departments, Vehicles (add Projects etc. as needed).
CREATE TABLE cost_category (
    cost_category_id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL,
    category_name VARCHAR(100) NOT NULL,
    allocate_revenue BOOLEAN NOT NULL DEFAULT TRUE,
    allocate_non_revenue BOOLEAN NOT NULL DEFAULT FALSE,
    is_primary BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE (company_id, category_name)
);

-- cost_center: Cost centres under each category. Expense lines, journal lines, employees, vehicles and production orders point to them; splits go to cost_allocation (Cost Allocation section).
CREATE TABLE cost_center (
    cost_center_id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL,
    cost_category_id BIGINT NOT NULL,
    parent_cost_center_id BIGINT,
    cost_center_code VARCHAR(30) NOT NULL,
    cost_center_name VARCHAR(150) NOT NULL,
    branch_id BIGINT,
    budget_amount NUMERIC(18,2) DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (company_id, cost_center_code)
);

-- branch_floor: Floors of each branch (ground floor retail, first floor wholesale). Used to track where each bill was made.
CREATE TABLE branch_floor (
    floor_id BIGSERIAL PRIMARY KEY,
    branch_id BIGINT NOT NULL,
    floor_code VARCHAR(20) NOT NULL,
    floor_name VARCHAR(100) NOT NULL,
    floor_number SMALLINT NOT NULL DEFAULT 0,
    purpose VARCHAR(100),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (branch_id, floor_code)
);

-- billing_counter: Billing counters / POS terminals on each floor.
CREATE TABLE billing_counter (
    counter_id BIGSERIAL PRIMARY KEY,
    floor_id BIGINT NOT NULL,
    counter_code VARCHAR(20) NOT NULL,
    counter_name VARCHAR(100),
    device_id VARCHAR(60),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (floor_id, counter_code)
);

-- department_category: Groups of departments: Front Office, Back Office, Operations, Support Services.
CREATE TABLE department_category (
    department_category_id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL,
    category_name VARCHAR(100) NOT NULL,
    description VARCHAR(250),
    UNIQUE (company_id, category_name)
);

-- department: Departments, each in a department category, optionally under a parent department and tied to a cost centre.
CREATE TABLE department (
    department_id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL,
    department_code VARCHAR(20),
    department_name VARCHAR(100) NOT NULL,
    department_category_id BIGINT,
    parent_department_id BIGINT,
    cost_center_id BIGINT,
    UNIQUE (company_id, department_name)
);

-- employee_category: Employee categories (Management, Staff, Workers, Contract Labour) with OT, PF and ESI rules.
CREATE TABLE employee_category (
    employee_category_id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL,
    category_code VARCHAR(20) NOT NULL,
    category_name VARCHAR(100) NOT NULL,
    ot_eligible BOOLEAN NOT NULL DEFAULT FALSE,
    pf_applicable BOOLEAN NOT NULL DEFAULT TRUE,
    esi_applicable BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (company_id, category_code)
);

-- designation: Job titles.
CREATE TABLE designation (
    designation_id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL,
    designation_name VARCHAR(100) NOT NULL,
    UNIQUE (company_id, designation_name)
);

-- employee: Employee master, branch-wise: branch, floor, department, designation, employee category, manager, cost centre, statutory numbers and salary bank account.
CREATE TABLE employee (
    employee_id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL,
    employee_code VARCHAR(20) NOT NULL,
    full_name VARCHAR(150) NOT NULL,
    gender VARCHAR(10),
    date_of_birth DATE,
    mobile_number VARCHAR(20) NOT NULL,
    email VARCHAR(150),
    address TEXT,
    emergency_contact VARCHAR(100),
    branch_id BIGINT NOT NULL,
    floor_id BIGINT,
    department_id BIGINT,
    designation_id BIGINT,
    employee_category_id BIGINT,
    reporting_to_id BIGINT,
    cost_center_id BIGINT,
    employment_type employment_type_enum NOT NULL DEFAULT 'PERMANENT',
    date_of_joining DATE NOT NULL,
    date_of_exit DATE,
    pan_number VARCHAR(20),
    uan_number VARCHAR(20),
    esi_number VARCHAR(20),
    bank_name VARCHAR(100),
    bank_account_no VARCHAR(40),
    bank_ifsc VARCHAR(20),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (company_id, employee_code)
);

-- branch_department: Which departments run at each branch, who heads them and the sanctioned headcount.
CREATE TABLE branch_department (
    branch_department_id BIGSERIAL PRIMARY KEY,
    branch_id BIGINT NOT NULL,
    department_id BIGINT NOT NULL,
    head_employee_id BIGINT,
    sanctioned_headcount SMALLINT NOT NULL DEFAULT 0,
    UNIQUE (branch_id, department_id)
);

-- employee_branch_history: History of employee transfers between branches.
CREATE TABLE employee_branch_history (
    history_id BIGSERIAL PRIMARY KEY,
    employee_id BIGINT NOT NULL,
    from_branch_id BIGINT,
    to_branch_id BIGINT NOT NULL,
    to_floor_id BIGINT,
    effective_date DATE NOT NULL,
    reason VARCHAR(200),
    approved_by_id BIGINT
);

-- warehouse: Godowns and stores. A branch can have several (main godown, factory store, damaged-goods store), plus a virtual TRANSIT warehouse for direct deliveries.
CREATE TABLE warehouse (
    warehouse_id BIGSERIAL PRIMARY KEY,
    branch_id BIGINT NOT NULL,
    warehouse_code VARCHAR(20) NOT NULL,
    warehouse_name VARCHAR(150) NOT NULL,
    warehouse_type warehouse_type_enum NOT NULL DEFAULT 'MAIN',
    address VARCHAR(250),
    incharge_employee_id BIGINT,
    area_sqft INTEGER,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (branch_id, warehouse_code)
);

-- app_user: Login accounts. Most are employees; outsiders such as the auditor have no employee record. Works with its own passwords or with Supabase Auth (auth_user_id).
CREATE TABLE app_user (
    user_id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL,
    employee_id BIGINT,
    username VARCHAR(60) NOT NULL,
    email VARCHAR(150),
    mobile_number VARCHAR(20),
    password_hash VARCHAR(255),
    auth_user_id UUID,
    default_branch_id BIGINT,
    two_factor_enabled BOOLEAN NOT NULL DEFAULT FALSE,
    failed_login_count SMALLINT NOT NULL DEFAULT 0,
    locked_until TIMESTAMPTZ,
    last_login_at TIMESTAMPTZ,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (company_id, username),
    UNIQUE (auth_user_id)
);

-- role: Job roles with limits: highest discount without approval and highest cash payment.
CREATE TABLE role (
    role_id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL,
    role_code VARCHAR(30) NOT NULL,
    role_name VARCHAR(100) NOT NULL,
    description VARCHAR(250),
    max_discount_percent NUMERIC(5,2) NOT NULL DEFAULT 0,
    max_cash_payment_amount NUMERIC(18,2) NOT NULL DEFAULT 0,
    is_system BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE (company_id, role_code)
);

-- permission: Every action that can be allowed: module + action (view, create, edit, cancel, approve, export ...).
CREATE TABLE permission (
    permission_id BIGSERIAL PRIMARY KEY,
    permission_code VARCHAR(60) NOT NULL UNIQUE,
    module VARCHAR(40) NOT NULL,
    action perm_action_enum NOT NULL,
    description VARCHAR(200),
    UNIQUE (module, action)
);

-- role_permission: Which permissions each role has.
CREATE TABLE role_permission (
    role_permission_id BIGSERIAL PRIMARY KEY,
    role_id BIGINT NOT NULL,
    permission_id BIGINT NOT NULL,
    UNIQUE (role_id, permission_id)
);

-- user_role: Which role a user has in which branch (NULL branch = all branches), with validity dates.
CREATE TABLE user_role (
    user_role_id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL,
    role_id BIGINT NOT NULL,
    branch_id BIGINT,
    valid_from DATE NOT NULL DEFAULT CURRENT_DATE,
    valid_to DATE,
    assigned_by_id BIGINT
);

-- user_branch_access: Branches a user can switch to in the app, and the one that opens by default.
CREATE TABLE user_branch_access (
    access_id BIGSERIAL PRIMARY KEY,
    user_id BIGINT NOT NULL,
    branch_id BIGINT NOT NULL,
    is_default BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE (user_id, branch_id)
);

-- user_login_log: Every login attempt, successful or failed, with device and IP address.
CREATE TABLE user_login_log (
    login_id BIGSERIAL PRIMARY KEY,
    user_id BIGINT,
    username_tried VARCHAR(60) NOT NULL,
    login_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    success BOOLEAN NOT NULL,
    ip_address VARCHAR(45),
    device VARCHAR(150),
    branch_id BIGINT,
    failure_reason VARCHAR(100)
);

-- pos_session: Cash drawer session per billing counter: opening cash, expected vs counted cash at close, excess or short, verification.
CREATE TABLE pos_session (
    pos_session_id BIGSERIAL PRIMARY KEY,
    branch_id BIGINT NOT NULL,
    counter_id BIGINT NOT NULL,
    cash_ledger_id BIGINT NOT NULL,
    opened_by_id BIGINT NOT NULL,
    opened_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    opening_cash NUMERIC(18,2) NOT NULL DEFAULT 0,
    closed_by_id BIGINT,
    closed_at TIMESTAMPTZ,
    expected_cash NUMERIC(18,2),
    counted_cash NUMERIC(18,2),
    difference NUMERIC(18,2),
    total_sales NUMERIC(18,2) NOT NULL DEFAULT 0,
    bill_count INTEGER NOT NULL DEFAULT 0,
    status pos_session_status_enum NOT NULL DEFAULT 'OPEN',
    verified_by_id BIGINT,
    remarks VARCHAR(250)
);

-- pos_cash_denomination: Note-by-note cash count at opening and closing.
CREATE TABLE pos_cash_denomination (
    denomination_id BIGSERIAL PRIMARY KEY,
    pos_session_id BIGINT NOT NULL,
    stage VARCHAR(10) NOT NULL CHECK (stage IN ('OPENING','CLOSING')),
    note_value NUMERIC(8,2) NOT NULL,
    note_count INTEGER NOT NULL CHECK (note_count >= 0),
    amount NUMERIC(18,2) NOT NULL,
    UNIQUE (pos_session_id, stage, note_value)
);

-- party: Customers and suppliers in one table, with mobile number, tax number, PAN, credit limit and their own ledger.
CREATE TABLE party (
    party_id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL,
    party_code VARCHAR(30) NOT NULL,
    party_type party_type_enum NOT NULL,
    party_name VARCHAR(200) NOT NULL,
    contact_person VARCHAR(150),
    mobile_number VARCHAR(20) NOT NULL,
    alt_mobile_number VARCHAR(20),
    whatsapp_number VARCHAR(20),
    landline VARCHAR(20),
    email VARCHAR(150),
    tax_number VARCHAR(30),
    pan_number VARCHAR(20),
    tax_registration VARCHAR(20) DEFAULT 'REGULAR',
    default_invoice_type invoice_type_enum DEFAULT 'RETAIL',
    price_level VARCHAR(20),
    credit_limit NUMERIC(18,2) DEFAULT 0,
    credit_days INTEGER DEFAULT 0,
    ledger_id BIGINT,
    home_branch_id BIGINT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (company_id, party_code)
);

-- party_address: Billing and shipping addresses. The state code decides CGST+SGST (same state) or IGST (other state).
CREATE TABLE party_address (
    address_id BIGSERIAL PRIMARY KEY,
    party_id BIGINT NOT NULL,
    address_type VARCHAR(20) NOT NULL DEFAULT 'BILLING',
    address_line1 VARCHAR(200),
    address_line2 VARCHAR(200),
    area VARCHAR(100),
    city VARCHAR(100),
    district VARCHAR(100),
    state VARCHAR(100),
    state_code VARCHAR(5),
    country VARCHAR(100) DEFAULT 'India',
    pincode VARCHAR(15),
    latitude NUMERIC(10,7),
    longitude NUMERIC(10,7),
    is_default BOOLEAN NOT NULL DEFAULT TRUE
);

-- unit: Units of measure.
CREATE TABLE unit (
    unit_id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL,
    unit_code VARCHAR(10) NOT NULL,
    unit_name VARCHAR(50) NOT NULL,
    UNIQUE (company_id, unit_code)
);

-- tax_rate: GST slabs.
CREATE TABLE tax_rate (
    tax_rate_id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL,
    tax_name VARCHAR(50) NOT NULL,
    tax_percent NUMERIC(6,3) NOT NULL,
    cess_percent NUMERIC(6,3) NOT NULL DEFAULT 0,
    UNIQUE (company_id, tax_name)
);

-- product_category: Product categories for the shop and website menu (Groceries > Rice & Grains ...).
CREATE TABLE product_category (
    product_category_id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL,
    parent_category_id BIGINT,
    category_name VARCHAR(100) NOT NULL,
    url_slug VARCHAR(120),
    sort_order SMALLINT NOT NULL DEFAULT 0,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (company_id, category_name)
);

-- item: Products with item type (trading, raw material, packing, finished good), HSN code, tax rate and separate purchase, wholesale and retail rates.
CREATE TABLE item (
    item_id BIGSERIAL PRIMARY KEY,
    product_category_id BIGINT,
    company_id BIGINT NOT NULL,
    item_code VARCHAR(40) NOT NULL,
    barcode VARCHAR(60),
    item_name VARCHAR(200) NOT NULL,
    item_type item_type_enum NOT NULL DEFAULT 'TRADING',
    hsn_sac_code VARCHAR(15),
    category VARCHAR(100),
    brand VARCHAR(100),
    unit_id BIGINT NOT NULL,
    tax_rate_id BIGINT,
    purchase_rate NUMERIC(18,4) DEFAULT 0,
    wholesale_rate NUMERIC(18,4) DEFAULT 0,
    retail_rate NUMERIC(18,4) DEFAULT 0,
    mrp NUMERIC(18,4) DEFAULT 0,
    reorder_level NUMERIC(18,3) DEFAULT 0,
    is_tax_inclusive BOOLEAN NOT NULL DEFAULT FALSE,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (company_id, item_code)
);

-- Tables from business_schema.pdf, pages 40-75 (sections 10-23).
-- Foreign keys are in 02_fks.sql.

-- sales_order: Customer order header, per branch. is_direct_delivery marks orders the supplier ships straight to the customer. order_channel says whether it came from the shop, website, app, phone or WhatsApp; online orders also store delivery slot, delivery charge and coupon.
CREATE TABLE sales_order (
    sales_order_id      BIGSERIAL PRIMARY KEY,
    company_id          BIGINT NOT NULL,
    branch_id           BIGINT NOT NULL,
    fy_id               BIGINT NOT NULL,
    order_no            VARCHAR(40) NOT NULL,
    order_date          DATE NOT NULL,
    customer_id         BIGINT NOT NULL,
    invoice_type        invoice_type_enum NOT NULL DEFAULT 'RETAIL',
    order_channel       order_channel_enum NOT NULL DEFAULT 'STORE',
    is_direct_delivery  BOOLEAN NOT NULL DEFAULT FALSE,
    supplier_party_id   BIGINT,
    fulfillment_type    fulfillment_enum NOT NULL DEFAULT 'DELIVERY',
    delivery_slot       VARCHAR(40),
    delivery_charge     NUMERIC(18,2) NOT NULL DEFAULT 0,
    coupon_code         VARCHAR(30),
    customer_ref_no     VARCHAR(60),
    expected_delivery   DATE,
    shipping_address_id BIGINT,
    sub_total           NUMERIC(18,2) NOT NULL DEFAULT 0,
    discount_type       discount_type_enum NOT NULL DEFAULT 'NONE',
    discount_value      NUMERIC(18,4) NOT NULL DEFAULT 0,
    discount_amount     NUMERIC(18,2) NOT NULL DEFAULT 0,
    tax_amount          NUMERIC(18,2) NOT NULL DEFAULT 0,
    grand_total         NUMERIC(18,2) NOT NULL DEFAULT 0,
    status              doc_status_enum NOT NULL DEFAULT 'CONFIRMED',
    remarks             TEXT,
    created_by          VARCHAR(100),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (branch_id, fy_id, order_no)
);

-- sales_order_item: Ordered items. invoiced_qty tracks how much has been billed, so one order can be invoiced in parts.
CREATE TABLE sales_order_item (
    so_item_id       BIGSERIAL PRIMARY KEY,
    sales_order_id   BIGINT NOT NULL,
    line_no          SMALLINT NOT NULL,
    item_id          BIGINT NOT NULL,
    qty              NUMERIC(18,3) NOT NULL CHECK (qty > 0),
    unit_id          BIGINT,
    rate             NUMERIC(18,4) NOT NULL,
    discount_percent NUMERIC(7,3) NOT NULL DEFAULT 0,
    discount_amount  NUMERIC(18,2) NOT NULL DEFAULT 0,
    tax_percent      NUMERIC(6,3) NOT NULL DEFAULT 0,
    tax_amount       NUMERIC(18,2) NOT NULL DEFAULT 0,
    line_total       NUMERIC(18,2) NOT NULL,
    invoiced_qty     NUMERIC(18,3) NOT NULL DEFAULT 0,
    UNIQUE (sales_order_id, line_no)
);

-- purchase_order: Order placed with a supplier, per branch. For a direct delivery it names the customer to ship to (ship_to_party_id) and the sales order it serves.
CREATE TABLE purchase_order (
    purchase_order_id     BIGSERIAL PRIMARY KEY,
    company_id            BIGINT NOT NULL,
    branch_id             BIGINT NOT NULL,
    fy_id                 BIGINT NOT NULL,
    order_no              VARCHAR(40) NOT NULL,
    order_date            DATE NOT NULL,
    supplier_id           BIGINT NOT NULL,
    expected_delivery     DATE,
    delivery_branch_id    BIGINT,
    is_direct_delivery    BOOLEAN NOT NULL DEFAULT FALSE,
    ship_to_party_id      BIGINT,
    ship_to_address_id    BIGINT,
    linked_sales_order_id BIGINT,
    sub_total             NUMERIC(18,2) NOT NULL DEFAULT 0,
    discount_type         discount_type_enum NOT NULL DEFAULT 'NONE',
    discount_value        NUMERIC(18,4) NOT NULL DEFAULT 0,
    discount_amount       NUMERIC(18,2) NOT NULL DEFAULT 0,
    tax_amount            NUMERIC(18,2) NOT NULL DEFAULT 0,
    grand_total           NUMERIC(18,2) NOT NULL DEFAULT 0,
    status                doc_status_enum NOT NULL DEFAULT 'CONFIRMED',
    terms                 TEXT,
    remarks               TEXT,
    created_by            VARCHAR(100),
    created_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (branch_id, fy_id, order_no),
    CHECK (NOT is_direct_delivery OR ship_to_party_id IS NOT NULL)
);

-- purchase_order_item: Ordered items. received_qty tracks how much has been billed by the supplier.
CREATE TABLE purchase_order_item (
    po_item_id        BIGSERIAL PRIMARY KEY,
    purchase_order_id BIGINT NOT NULL,
    line_no           SMALLINT NOT NULL,
    item_id           BIGINT NOT NULL,
    qty               NUMERIC(18,3) NOT NULL CHECK (qty > 0),
    unit_id           BIGINT,
    rate              NUMERIC(18,4) NOT NULL,
    discount_percent  NUMERIC(7,3) NOT NULL DEFAULT 0,
    discount_amount   NUMERIC(18,2) NOT NULL DEFAULT 0,
    tax_percent       NUMERIC(6,3) NOT NULL DEFAULT 0,
    tax_amount        NUMERIC(18,2) NOT NULL DEFAULT 0,
    line_total        NUMERIC(18,2) NOT NULL,
    received_qty      NUMERIC(18,3) NOT NULL DEFAULT 0,
    UNIQUE (purchase_order_id, line_no)
);

-- purchase_invoice: Supplier bill. For a direct delivery it is booked into the TRANSIT warehouse and names the customer who received the goods. Records the receiving warehouse and the employee and floor that entered it. Links to the purchase order, stores the supplier's own bill number, line and bill-level discounts, CGST/SGST/IGST and round-off. A bill without discount simply has discount type NONE and zero amounts.
CREATE TABLE purchase_invoice (
    purchase_invoice_id    BIGSERIAL PRIMARY KEY,
    company_id             BIGINT NOT NULL,
    branch_id              BIGINT NOT NULL,
    fy_id                  BIGINT NOT NULL,
    invoice_no             VARCHAR(40) NOT NULL,
    invoice_date           DATE NOT NULL,
    supplier_id            BIGINT NOT NULL,
    supplier_invoice_no    VARCHAR(60) NOT NULL,
    supplier_invoice_date  DATE,
    purchase_order_id      BIGINT,
    warehouse_id           BIGINT,
    is_direct_delivery     BOOLEAN NOT NULL DEFAULT FALSE,
    ship_to_party_id       BIGINT,
    ship_to_address_id     BIGINT,
    linked_sales_order_id  BIGINT,
    entered_by_employee_id BIGINT,
    floor_id               BIGINT,
    place_of_supply        VARCHAR(5),
    is_interstate          BOOLEAN NOT NULL DEFAULT FALSE,
    due_date               DATE,
    gross_amount           NUMERIC(18,2) NOT NULL DEFAULT 0,
    item_discount_total    NUMERIC(18,2) NOT NULL DEFAULT 0,
    bill_discount_type     discount_type_enum NOT NULL DEFAULT 'NONE',
    bill_discount_value    NUMERIC(18,4) NOT NULL DEFAULT 0,
    bill_discount_amount   NUMERIC(18,2) NOT NULL DEFAULT 0,
    taxable_amount         NUMERIC(18,2) NOT NULL DEFAULT 0,
    cgst_amount            NUMERIC(18,2) NOT NULL DEFAULT 0,
    sgst_amount            NUMERIC(18,2) NOT NULL DEFAULT 0,
    igst_amount            NUMERIC(18,2) NOT NULL DEFAULT 0,
    cess_amount            NUMERIC(18,2) NOT NULL DEFAULT 0,
    other_charges          NUMERIC(18,2) NOT NULL DEFAULT 0,
    round_off              NUMERIC(8,2) NOT NULL DEFAULT 0,
    grand_total            NUMERIC(18,2) NOT NULL DEFAULT 0,
    paid_amount            NUMERIC(18,2) NOT NULL DEFAULT 0,
    returned_amount        NUMERIC(18,2) NOT NULL DEFAULT 0,
    payment_status         pay_status_enum NOT NULL DEFAULT 'UNPAID',
    status                 doc_status_enum NOT NULL DEFAULT 'CONFIRMED',
    remarks                TEXT,
    created_by             VARCHAR(100),
    created_at             TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (branch_id, fy_id, invoice_no),
    UNIQUE (company_id, supplier_id, supplier_invoice_no)
);

-- purchase_invoice_item: Item break-up of the bill, each line optionally linked to its purchase order line.
CREATE TABLE purchase_invoice_item (
    pi_item_id          BIGSERIAL PRIMARY KEY,
    purchase_invoice_id BIGINT NOT NULL,
    line_no             SMALLINT NOT NULL,
    po_item_id          BIGINT,
    item_id             BIGINT NOT NULL,
    batch_no            VARCHAR(40),
    expiry_date         DATE,
    qty                 NUMERIC(18,3) NOT NULL CHECK (qty > 0),
    free_qty            NUMERIC(18,3) NOT NULL DEFAULT 0,
    unit_id             BIGINT,
    rate                NUMERIC(18,4) NOT NULL,
    gross_amount        NUMERIC(18,2) NOT NULL,
    discount_percent    NUMERIC(7,3) NOT NULL DEFAULT 0,
    discount_amount     NUMERIC(18,2) NOT NULL DEFAULT 0,
    taxable_amount      NUMERIC(18,2) NOT NULL,
    tax_percent         NUMERIC(6,3) NOT NULL DEFAULT 0,
    cgst_amount         NUMERIC(18,2) NOT NULL DEFAULT 0,
    sgst_amount         NUMERIC(18,2) NOT NULL DEFAULT 0,
    igst_amount         NUMERIC(18,2) NOT NULL DEFAULT 0,
    cess_amount         NUMERIC(18,2) NOT NULL DEFAULT 0,
    line_total          NUMERIC(18,2) NOT NULL,
    returned_qty        NUMERIC(18,3) NOT NULL DEFAULT 0,
    UNIQUE (purchase_invoice_id, line_no)
);

-- sales_invoice: Customer bill. invoice_type = WHOLESALE or RETAIL. Links to the sales order; supports walk-in retail customers, line and bill discounts, taxes and round-off. For a direct delivery it links to the purchase invoice and stores the supplier as dispatch-from (for the e-way bill). Also records who billed it, the salesperson, floor, counter, warehouse and cost centre.
CREATE TABLE sales_invoice (
    sales_invoice_id           BIGSERIAL PRIMARY KEY,
    company_id                 BIGINT NOT NULL,
    branch_id                  BIGINT NOT NULL,
    fy_id                      BIGINT NOT NULL,
    invoice_no                 VARCHAR(40) NOT NULL,
    invoice_date               DATE NOT NULL,
    invoice_type               invoice_type_enum NOT NULL,
    is_cash_sale               BOOLEAN NOT NULL DEFAULT FALSE,
    customer_id                BIGINT,
    walkin_name                VARCHAR(150),
    walkin_mobile              VARCHAR(20),
    sales_order_id             BIGINT,
    billing_address_id         BIGINT,
    shipping_address_id        BIGINT,
    place_of_supply            VARCHAR(5),
    is_interstate              BOOLEAN NOT NULL DEFAULT FALSE,
    due_date                   DATE,
    warehouse_id               BIGINT,
    is_direct_delivery         BOOLEAN NOT NULL DEFAULT FALSE,
    linked_purchase_invoice_id BIGINT,
    dispatch_from_party_id     BIGINT,
    dispatch_from_address_id   BIGINT,
    billed_by_employee_id      BIGINT,
    salesperson_employee_id    BIGINT,
    floor_id                   BIGINT,
    counter_id                 BIGINT,
    pos_session_id             BIGINT,
    held_at                    TIMESTAMPTZ,
    cost_center_id             BIGINT,
    gross_amount               NUMERIC(18,2) NOT NULL DEFAULT 0,
    item_discount_total        NUMERIC(18,2) NOT NULL DEFAULT 0,
    bill_discount_type         discount_type_enum NOT NULL DEFAULT 'NONE',
    bill_discount_value        NUMERIC(18,4) NOT NULL DEFAULT 0,
    bill_discount_amount       NUMERIC(18,2) NOT NULL DEFAULT 0,
    taxable_amount             NUMERIC(18,2) NOT NULL DEFAULT 0,
    cgst_amount                NUMERIC(18,2) NOT NULL DEFAULT 0,
    sgst_amount                NUMERIC(18,2) NOT NULL DEFAULT 0,
    igst_amount                NUMERIC(18,2) NOT NULL DEFAULT 0,
    cess_amount                NUMERIC(18,2) NOT NULL DEFAULT 0,
    other_charges              NUMERIC(18,2) NOT NULL DEFAULT 0,
    round_off                  NUMERIC(8,2) NOT NULL DEFAULT 0,
    grand_total                NUMERIC(18,2) NOT NULL DEFAULT 0,
    received_amount            NUMERIC(18,2) NOT NULL DEFAULT 0,
    returned_amount            NUMERIC(18,2) NOT NULL DEFAULT 0,
    payment_status             pay_status_enum NOT NULL DEFAULT 'UNPAID',
    status                     doc_status_enum NOT NULL DEFAULT 'CONFIRMED',
    remarks                    TEXT,
    created_by                 VARCHAR(100),
    created_at                 TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (branch_id, fy_id, invoice_no),
    CHECK (customer_id IS NOT NULL OR invoice_type = 'RETAIL')
);

-- sales_invoice_item: Item break-up of the bill, each line optionally linked to its sales order line.
CREATE TABLE sales_invoice_item (
    si_item_id       BIGSERIAL PRIMARY KEY,
    sales_invoice_id BIGINT NOT NULL,
    line_no          SMALLINT NOT NULL,
    so_item_id       BIGINT,
    item_id          BIGINT NOT NULL,
    batch_no         VARCHAR(40),
    qty              NUMERIC(18,3) NOT NULL CHECK (qty > 0),
    free_qty         NUMERIC(18,3) NOT NULL DEFAULT 0,
    unit_id          BIGINT,
    mrp              NUMERIC(18,4),
    rate             NUMERIC(18,4) NOT NULL,
    gross_amount     NUMERIC(18,2) NOT NULL,
    discount_percent NUMERIC(7,3) NOT NULL DEFAULT 0,
    discount_amount  NUMERIC(18,2) NOT NULL DEFAULT 0,
    taxable_amount   NUMERIC(18,2) NOT NULL,
    tax_percent      NUMERIC(6,3) NOT NULL DEFAULT 0,
    cgst_amount      NUMERIC(18,2) NOT NULL DEFAULT 0,
    sgst_amount      NUMERIC(18,2) NOT NULL DEFAULT 0,
    igst_amount      NUMERIC(18,2) NOT NULL DEFAULT 0,
    cess_amount      NUMERIC(18,2) NOT NULL DEFAULT 0,
    line_total       NUMERIC(18,2) NOT NULL,
    cost_rate        NUMERIC(18,4),
    returned_qty     NUMERIC(18,3) NOT NULL DEFAULT 0,
    UNIQUE (sales_invoice_id, line_no)
);

-- purchase_return: Debit note to a supplier. return_type FULL = whole bill returned (bill to bill), PARTIAL = some items or quantity.
CREATE TABLE purchase_return (
    purchase_return_id  BIGSERIAL PRIMARY KEY,
    company_id          BIGINT NOT NULL,
    branch_id           BIGINT NOT NULL,
    fy_id               BIGINT NOT NULL,
    return_no           VARCHAR(40) NOT NULL,
    return_date         DATE NOT NULL,
    supplier_id         BIGINT NOT NULL,
    purchase_invoice_id BIGINT,
    return_type         return_type_enum NOT NULL,
    reason              VARCHAR(200),
    gross_amount        NUMERIC(18,2) NOT NULL DEFAULT 0,
    discount_amount     NUMERIC(18,2) NOT NULL DEFAULT 0,
    taxable_amount      NUMERIC(18,2) NOT NULL DEFAULT 0,
    cgst_amount         NUMERIC(18,2) NOT NULL DEFAULT 0,
    sgst_amount         NUMERIC(18,2) NOT NULL DEFAULT 0,
    igst_amount         NUMERIC(18,2) NOT NULL DEFAULT 0,
    round_off           NUMERIC(8,2) NOT NULL DEFAULT 0,
    grand_total         NUMERIC(18,2) NOT NULL DEFAULT 0,
    adjusted_amount     NUMERIC(18,2) NOT NULL DEFAULT 0,
    status              doc_status_enum NOT NULL DEFAULT 'CONFIRMED',
    remarks             TEXT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (branch_id, fy_id, return_no)
);

-- purchase_return_item: Returned items, each linked to the original purchase invoice line.
CREATE TABLE purchase_return_item (
    pr_item_id         BIGSERIAL PRIMARY KEY,
    purchase_return_id BIGINT NOT NULL,
    line_no            SMALLINT NOT NULL,
    pi_item_id         BIGINT,
    item_id            BIGINT NOT NULL,
    batch_no           VARCHAR(40),
    qty                NUMERIC(18,3) NOT NULL CHECK (qty > 0),
    rate               NUMERIC(18,4) NOT NULL,
    discount_amount    NUMERIC(18,2) NOT NULL DEFAULT 0,
    taxable_amount     NUMERIC(18,2) NOT NULL,
    tax_percent        NUMERIC(6,3) NOT NULL DEFAULT 0,
    tax_amount         NUMERIC(18,2) NOT NULL DEFAULT 0,
    line_total         NUMERIC(18,2) NOT NULL,
    UNIQUE (purchase_return_id, line_no)
);

-- sales_return: Credit note to a customer. return_type FULL (bill to bill) or PARTIAL.
CREATE TABLE sales_return (
    sales_return_id  BIGSERIAL PRIMARY KEY,
    company_id       BIGINT NOT NULL,
    branch_id        BIGINT NOT NULL,
    fy_id            BIGINT NOT NULL,
    return_no        VARCHAR(40) NOT NULL,
    return_date      DATE NOT NULL,
    customer_id      BIGINT,
    sales_invoice_id BIGINT,
    return_type      return_type_enum NOT NULL,
    reason           VARCHAR(200),
    refund_mode      VARCHAR(20) DEFAULT 'ADJUST',
    gross_amount     NUMERIC(18,2) NOT NULL DEFAULT 0,
    discount_amount  NUMERIC(18,2) NOT NULL DEFAULT 0,
    taxable_amount   NUMERIC(18,2) NOT NULL DEFAULT 0,
    cgst_amount      NUMERIC(18,2) NOT NULL DEFAULT 0,
    sgst_amount      NUMERIC(18,2) NOT NULL DEFAULT 0,
    igst_amount      NUMERIC(18,2) NOT NULL DEFAULT 0,
    round_off        NUMERIC(8,2) NOT NULL DEFAULT 0,
    grand_total      NUMERIC(18,2) NOT NULL DEFAULT 0,
    adjusted_amount  NUMERIC(18,2) NOT NULL DEFAULT 0,
    status           doc_status_enum NOT NULL DEFAULT 'CONFIRMED',
    remarks          TEXT,
    created_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (branch_id, fy_id, return_no)
);

-- sales_return_item: Returned items, each linked to the original sales invoice line.
CREATE TABLE sales_return_item (
    sr_item_id      BIGSERIAL PRIMARY KEY,
    sales_return_id BIGINT NOT NULL,
    line_no         SMALLINT NOT NULL,
    si_item_id      BIGINT,
    item_id         BIGINT NOT NULL,
    batch_no        VARCHAR(40),
    qty             NUMERIC(18,3) NOT NULL CHECK (qty > 0),
    rate            NUMERIC(18,4) NOT NULL,
    discount_amount NUMERIC(18,2) NOT NULL DEFAULT 0,
    taxable_amount  NUMERIC(18,2) NOT NULL,
    tax_percent     NUMERIC(6,3) NOT NULL DEFAULT 0,
    tax_amount      NUMERIC(18,2) NOT NULL DEFAULT 0,
    line_total      NUMERIC(18,2) NOT NULL,
    is_damaged      BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE (sales_return_id, line_no)
);

-- payment: One table for money received (RECEIPT), money paid (PAYMENT) and CONTRA (cash to bank, bank to cash). Money moves from from_ledger_id to to_ledger_id.
CREATE TABLE payment (
    payment_id         BIGSERIAL PRIMARY KEY,
    company_id         BIGINT NOT NULL,
    branch_id          BIGINT NOT NULL,
    fy_id              BIGINT NOT NULL,
    voucher_no         VARCHAR(40) NOT NULL,
    voucher_date       DATE NOT NULL,
    payment_type       payment_type_enum NOT NULL,
    contra_type        contra_type_enum,
    party_id           BIGINT,
    from_ledger_id     BIGINT NOT NULL,
    to_ledger_id       BIGINT NOT NULL,
    payment_mode       payment_mode_enum NOT NULL DEFAULT 'CASH',
    amount             NUMERIC(18,2) NOT NULL CHECK (amount > 0),
    discount_allowed   NUMERIC(18,2) NOT NULL DEFAULT 0,
    tds_amount         NUMERIC(18,2) NOT NULL DEFAULT 0,
    allocated_amount   NUMERIC(18,2) NOT NULL DEFAULT 0,
    unallocated_amount NUMERIC(18,2) NOT NULL DEFAULT 0,
    cheque_no          VARCHAR(30),
    cheque_date        DATE,
    reference_no       VARCHAR(60),
    bank_name          VARCHAR(100),
    is_cleared         BOOLEAN NOT NULL DEFAULT TRUE,
    cleared_date       DATE,
    narration          TEXT,
    status             doc_status_enum NOT NULL DEFAULT 'CONFIRMED',
    created_by         VARCHAR(100),
    created_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (branch_id, fy_id, payment_type, voucher_no),
    CHECK (from_ledger_id <> to_ledger_id),
    CHECK ( (payment_type = 'CONTRA' AND contra_type IS NOT NULL AND party_id IS NULL) OR (payment_type <> 'CONTRA' AND contra_type IS NULL) )
);

-- payment_allocation: Links a payment to one or more bills. This gives single-bill, multi-bill, part payment and several part payments of one bill. Any amount not allocated is an advance.
CREATE TABLE payment_allocation (
    allocation_id          BIGSERIAL PRIMARY KEY,
    payment_id             BIGINT NOT NULL,
    sales_invoice_id       BIGINT,
    purchase_invoice_id    BIGINT,
    sales_return_id        BIGINT,
    purchase_return_id     BIGINT,
    invoice_balance_before NUMERIC(18,2),
    allocated_amount       NUMERIC(18,2) NOT NULL CHECK (allocated_amount > 0),
    is_part_payment        BOOLEAN NOT NULL DEFAULT FALSE,
    CHECK ( num_nonnulls(sales_invoice_id, purchase_invoice_id, sales_return_id, purchase_return_id) = 1 )
);

-- invoice_payment_split: How a counter bill was paid: one bill can be split across cash, UPI, card and so on, linked to the POS session.
CREATE TABLE invoice_payment_split (
    split_id         BIGSERIAL PRIMARY KEY,
    sales_invoice_id BIGINT NOT NULL,
    payment_mode     payment_mode_enum NOT NULL,
    amount           NUMERIC(18,2) NOT NULL CHECK (amount > 0),
    ledger_id        BIGINT NOT NULL,
    reference_no     VARCHAR(60),
    card_last4       CHAR(4),
    pos_session_id   BIGINT,
    payment_id       BIGINT,
    received_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- expense_voucher: Daily expense entry paid from a branch's cash (or bank).
CREATE TABLE expense_voucher (
    expense_voucher_id  BIGSERIAL PRIMARY KEY,
    company_id          BIGINT NOT NULL,
    branch_id           BIGINT NOT NULL,
    fy_id               BIGINT NOT NULL,
    voucher_no          VARCHAR(40) NOT NULL,
    voucher_date        DATE NOT NULL,
    paid_from_ledger_id BIGINT NOT NULL,
    total_amount        NUMERIC(18,2) NOT NULL DEFAULT 0,
    paid_to             VARCHAR(150),
    narration           TEXT,
    attachment_url      TEXT,
    created_by          VARCHAR(100),
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (branch_id, fy_id, voucher_no)
);

-- expense_voucher_line: Expense break-up across ledgers (Tea/Staff Welfare, Travel, Rent ...).
CREATE TABLE expense_voucher_line (
    line_id            BIGSERIAL PRIMARY KEY,
    expense_voucher_id BIGINT NOT NULL,
    expense_ledger_id  BIGINT NOT NULL,
    cost_center_id     BIGINT,
    amount             NUMERIC(18,2) NOT NULL CHECK (amount > 0),
    tax_amount         NUMERIC(18,2) NOT NULL DEFAULT 0,
    bill_no            VARCHAR(40),
    description        VARCHAR(250)
);

-- cash_day_close: End-of-day cash count per branch, compared with the book balance.
CREATE TABLE cash_day_close (
    close_id        BIGSERIAL PRIMARY KEY,
    branch_id       BIGINT NOT NULL,
    cash_ledger_id  BIGINT NOT NULL,
    close_date      DATE NOT NULL,
    opening_balance NUMERIC(18,2) NOT NULL,
    total_receipts  NUMERIC(18,2) NOT NULL,
    total_payments  NUMERIC(18,2) NOT NULL,
    closing_balance NUMERIC(18,2) NOT NULL,
    physical_cash   NUMERIC(18,2),
    difference      NUMERIC(18,2),
    closed_by       VARCHAR(100),
    closed_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (branch_id, cash_ledger_id, close_date)
);

-- journal_voucher: Journal entries. journal_type BRANCH_TRANSFER records money (or stock) moved from one branch to another.
CREATE TABLE journal_voucher (
    journal_id     BIGSERIAL PRIMARY KEY,
    company_id     BIGINT NOT NULL,
    branch_id      BIGINT NOT NULL,
    fy_id          BIGINT NOT NULL,
    voucher_no     VARCHAR(40) NOT NULL,
    voucher_date   DATE NOT NULL,
    journal_type   journal_type_enum NOT NULL DEFAULT 'GENERAL',
    from_branch_id BIGINT,
    to_branch_id   BIGINT,
    total_debit    NUMERIC(18,2) NOT NULL DEFAULT 0,
    total_credit   NUMERIC(18,2) NOT NULL DEFAULT 0,
    narration      TEXT,
    status         doc_status_enum NOT NULL DEFAULT 'CONFIRMED',
    created_by     VARCHAR(100),
    created_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (branch_id, fy_id, voucher_no),
    CHECK (total_debit = total_credit),
    CHECK ( journal_type <> 'BRANCH_TRANSFER' OR (from_branch_id IS NOT NULL AND to_branch_id IS NOT NULL AND from_branch_id <> to_branch_id) )
);

-- journal_line: Debit/credit lines. Each line has its own branch_id (and optional cost centre), so one voucher updates the books of both branches through Inter-Branch ledgers.
CREATE TABLE journal_line (
    journal_line_id BIGSERIAL PRIMARY KEY,
    journal_id      BIGINT NOT NULL,
    line_no         SMALLINT NOT NULL,
    branch_id       BIGINT NOT NULL,
    ledger_id       BIGINT NOT NULL,
    party_id        BIGINT,
    cost_center_id  BIGINT,
    debit           NUMERIC(18,2) NOT NULL DEFAULT 0,
    credit          NUMERIC(18,2) NOT NULL DEFAULT 0,
    line_narration  VARCHAR(250),
    UNIQUE (journal_id, line_no),
    CHECK (debit >= 0 AND credit >= 0 AND (debit = 0) <> (credit = 0))
);

-- ledger_entry: Every voucher above writes balanced debit/credit rows here. Ledger statements, cash book, trial balance and profit & loss all read from this table.
CREATE TABLE ledger_entry (
    entry_id     BIGSERIAL PRIMARY KEY,
    company_id   BIGINT NOT NULL,
    branch_id    BIGINT NOT NULL,
    fy_id        BIGINT NOT NULL,
    entry_date   DATE NOT NULL,
    ledger_id    BIGINT NOT NULL,
    party_id     BIGINT,
    debit        NUMERIC(18,2) NOT NULL DEFAULT 0,
    credit       NUMERIC(18,2) NOT NULL DEFAULT 0,
    voucher_type voucher_type_enum NOT NULL,
    voucher_id   BIGINT NOT NULL,
    voucher_no   VARCHAR(40) NOT NULL,
    narration    VARCHAR(300),
    created_at   TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (debit >= 0 AND credit >= 0 AND (debit = 0) <> (credit = 0))
);

-- cost_allocation: Splits a ledger posting across cost centres (for example rent 60% Sales / 40% Warehouse).
CREATE TABLE cost_allocation (
    allocation_id  BIGSERIAL PRIMARY KEY,
    entry_id       BIGINT NOT NULL,
    cost_center_id BIGINT NOT NULL,
    amount         NUMERIC(18,2) NOT NULL CHECK (amount > 0),
    percent        NUMERIC(7,3),
    UNIQUE (entry_id, cost_center_id)
);

-- bank_statement: Imported bank statement for a bank ledger and period.
CREATE TABLE bank_statement (
    statement_id    BIGSERIAL PRIMARY KEY,
    bank_ledger_id  BIGINT NOT NULL,
    period_from     DATE NOT NULL,
    period_to       DATE NOT NULL,
    opening_balance NUMERIC(18,2) NOT NULL,
    closing_balance NUMERIC(18,2) NOT NULL,
    file_name       VARCHAR(200),
    imported_by_id  BIGINT,
    imported_at     TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (bank_ledger_id, period_from, period_to)
);

-- bank_statement_line: Each statement line, matched to the bank-side posting in our books (or left unmatched).
CREATE TABLE bank_statement_line (
    line_id          BIGSERIAL PRIMARY KEY,
    statement_id     BIGINT NOT NULL,
    txn_date         DATE NOT NULL,
    value_date       DATE,
    description      VARCHAR(250) NOT NULL,
    reference_no     VARCHAR(60),
    withdrawal       NUMERIC(18,2) NOT NULL DEFAULT 0,
    deposit          NUMERIC(18,2) NOT NULL DEFAULT 0,
    running_balance  NUMERIC(18,2),
    match_status     match_status_enum NOT NULL DEFAULT 'UNMATCHED',
    matched_entry_id BIGINT,
    matched_by_id    BIGINT,
    matched_at       TIMESTAMPTZ,
    CHECK ((withdrawal = 0) <> (deposit = 0))
);

-- bank_reconciliation: Month-end reconciliation: balance as per books, adjusted for items not yet in the bank or not yet in the books, equals balance as per bank.
CREATE TABLE bank_reconciliation (
    recon_id                    BIGSERIAL PRIMARY KEY,
    bank_ledger_id              BIGINT NOT NULL,
    statement_id                BIGINT,
    as_on_date                  DATE NOT NULL,
    balance_as_per_books        NUMERIC(18,2) NOT NULL,
    add_cheques_not_presented   NUMERIC(18,2) NOT NULL DEFAULT 0,
    less_deposits_not_credited  NUMERIC(18,2) NOT NULL DEFAULT 0,
    less_bank_debits_not_booked NUMERIC(18,2) NOT NULL DEFAULT 0,
    add_bank_credits_not_booked NUMERIC(18,2) NOT NULL DEFAULT 0,
    balance_as_per_bank         NUMERIC(18,2) NOT NULL,
    difference                  NUMERIC(18,2) NOT NULL DEFAULT 0,
    status                      VARCHAR(20) NOT NULL DEFAULT 'DRAFT',
    reconciled_by_id            BIGINT,
    UNIQUE (bank_ledger_id, as_on_date)
);

-- cheque_register: Every cheque issued or received: post-dated, in hand, deposited, cleared, bounced (with reason and charges), replaced.
CREATE TABLE cheque_register (
    cheque_id             BIGSERIAL PRIMARY KEY,
    company_id            BIGINT NOT NULL,
    branch_id             BIGINT NOT NULL,
    direction             cheque_direction_enum NOT NULL,
    bank_ledger_id        BIGINT NOT NULL,
    party_id              BIGINT,
    cheque_no             VARCHAR(20) NOT NULL,
    cheque_date           DATE NOT NULL,
    amount                NUMERIC(18,2) NOT NULL CHECK (amount > 0),
    drawee_bank           VARCHAR(100),
    is_post_dated         BOOLEAN NOT NULL DEFAULT FALSE,
    status                cheque_status_enum NOT NULL,
    deposited_on          DATE,
    cleared_on            DATE,
    bounced_on            DATE,
    bounce_reason         VARCHAR(150),
    bounce_charges        NUMERIC(10,2) NOT NULL DEFAULT 0,
    payment_id            BIGINT,
    replaced_by_cheque_id BIGINT,
    remarks               VARCHAR(250),
    UNIQUE (bank_ledger_id, direction, cheque_no, party_id)
);

-- document_activity_log: Every create / edit / approve / print / cancel of a bill, with employee, branch, floor, counter and time. Edits keep old and new values.
CREATE TABLE document_activity_log (
    activity_id   BIGSERIAL PRIMARY KEY,
    company_id    BIGINT NOT NULL,
    document_type voucher_type_enum NOT NULL,
    document_id   BIGINT NOT NULL,
    document_no   VARCHAR(40) NOT NULL,
    action        doc_action_enum NOT NULL,
    employee_id   BIGINT NOT NULL,
    branch_id     BIGINT NOT NULL,
    floor_id      BIGINT,
    counter_id    BIGINT,
    action_time   TIMESTAMPTZ NOT NULL DEFAULT now(),
    device_ip     VARCHAR(45),
    old_value     JSONB,
    new_value     JSONB,
    remarks       VARCHAR(250)
);

-- Tables from business_schema.pdf pages 76-100 (sections 24-28).

-- stock_ledger: Every stock movement in or out of a warehouse: purchases, sales, returns, transfers, material issue and production.
CREATE TABLE stock_ledger (
    stock_entry_id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL,
    branch_id BIGINT NOT NULL,
    warehouse_id BIGINT NOT NULL,
    item_id BIGINT NOT NULL,
    entry_date DATE NOT NULL,
    batch_no VARCHAR(40),
    qty_in NUMERIC(18,3) NOT NULL DEFAULT 0,
    qty_out NUMERIC(18,3) NOT NULL DEFAULT 0,
    rate NUMERIC(18,4) NOT NULL DEFAULT 0,
    value NUMERIC(18,2) NOT NULL DEFAULT 0,
    voucher_type voucher_type_enum NOT NULL,
    voucher_id BIGINT NOT NULL,
    voucher_no VARCHAR(40) NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (qty_in >= 0 AND qty_out >= 0 AND (qty_in = 0) <> (qty_out = 0))
);

-- stock_transfer: Company-internal transfer of goods from one warehouse to another (same or other branch).
CREATE TABLE stock_transfer (
    stock_transfer_id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL,
    fy_id BIGINT NOT NULL,
    transfer_no VARCHAR(40) NOT NULL,
    transfer_date DATE NOT NULL,
    from_branch_id BIGINT NOT NULL,
    from_warehouse_id BIGINT NOT NULL,
    to_branch_id BIGINT NOT NULL,
    to_warehouse_id BIGINT NOT NULL,
    total_value NUMERIC(18,2) NOT NULL DEFAULT 0,
    status transfer_status_enum NOT NULL DEFAULT 'DRAFT',
    sent_by_id BIGINT,
    received_by_id BIGINT,
    received_date DATE,
    remarks TEXT,
    UNIQUE (from_branch_id, fy_id, transfer_no),
    CHECK (from_warehouse_id <> to_warehouse_id)
);

-- stock_transfer_item: Items sent and received on the transfer, including damage.
CREATE TABLE stock_transfer_item (
    st_item_id BIGSERIAL PRIMARY KEY,
    stock_transfer_id BIGINT NOT NULL,
    item_id BIGINT NOT NULL,
    batch_no VARCHAR(40),
    qty_sent NUMERIC(18,3) NOT NULL CHECK (qty_sent > 0),
    qty_received NUMERIC(18,3) NOT NULL DEFAULT 0,
    qty_damaged NUMERIC(18,3) NOT NULL DEFAULT 0,
    rate NUMERIC(18,4) NOT NULL,
    amount NUMERIC(18,2) NOT NULL
);

-- stock_count: Physical stock check of a warehouse (full, cycle or spot), with who counted and who approved.
CREATE TABLE stock_count (
    stock_count_id BIGSERIAL PRIMARY KEY,
    branch_id BIGINT NOT NULL,
    warehouse_id BIGINT NOT NULL,
    count_no VARCHAR(40) NOT NULL UNIQUE,
    count_date DATE NOT NULL,
    count_type VARCHAR(10) NOT NULL DEFAULT 'CYCLE' CHECK (count_type IN ('FULL','CYCLE','SPOT')),
    status count_status_enum NOT NULL DEFAULT 'DRAFT',
    counted_by_id BIGINT,
    approved_by_id BIGINT,
    remarks VARCHAR(250)
);

-- stock_count_item: Book quantity vs counted quantity per item; the difference is calculated automatically.
CREATE TABLE stock_count_item (
    count_item_id BIGSERIAL PRIMARY KEY,
    stock_count_id BIGINT NOT NULL,
    item_id BIGINT NOT NULL,
    batch_no VARCHAR(40),
    system_qty NUMERIC(18,3) NOT NULL,
    counted_qty NUMERIC(18,3) NOT NULL,
    difference_qty NUMERIC(18,3) GENERATED ALWAYS AS (counted_qty - system_qty) STORED,
    rate NUMERIC(18,4) NOT NULL DEFAULT 0,
    reason VARCHAR(150)
);

-- stock_adjustment: Approved stock write-off or write-up, from a count or on its own, posted to accounts.
CREATE TABLE stock_adjustment (
    stock_adjustment_id BIGSERIAL PRIMARY KEY,
    branch_id BIGINT NOT NULL,
    warehouse_id BIGINT NOT NULL,
    adjustment_no VARCHAR(40) NOT NULL UNIQUE,
    adjustment_date DATE NOT NULL,
    stock_count_id BIGINT,
    total_value NUMERIC(18,2) NOT NULL DEFAULT 0,
    status approval_enum NOT NULL DEFAULT 'PENDING',
    created_by_id BIGINT,
    approved_by_id BIGINT,
    journal_id BIGINT,
    remarks VARCHAR(250)
);

-- stock_adjustment_item: Items adjusted with reason: damage, expiry, shortage, excess, theft, free sample.
CREATE TABLE stock_adjustment_item (
    adj_item_id BIGSERIAL PRIMARY KEY,
    stock_adjustment_id BIGINT NOT NULL,
    item_id BIGINT NOT NULL,
    batch_no VARCHAR(40),
    qty_change NUMERIC(18,3) NOT NULL CHECK (qty_change <> 0),
    rate NUMERIC(18,4) NOT NULL,
    value NUMERIC(18,2) NOT NULL,
    reason adjust_reason_enum NOT NULL,
    remarks VARCHAR(200)
);

-- transporter: Outside transport companies (for hired trucks and freight bills).
CREATE TABLE transporter (
    transporter_id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL,
    transporter_name VARCHAR(150) NOT NULL,
    tax_number VARCHAR(30),
    contact_person VARCHAR(100),
    mobile_number VARCHAR(20),
    address VARCHAR(250),
    party_id BIGINT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE
);

-- vehicle: Own and hired vehicles, with capacity and cost centre for running costs.
CREATE TABLE vehicle (
    vehicle_id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL,
    vehicle_number VARCHAR(20) NOT NULL,
    vehicle_type VARCHAR(50),
    make_model VARCHAR(100),
    ownership ownership_enum NOT NULL DEFAULT 'OWN',
    transporter_id BIGINT,
    home_branch_id BIGINT,
    capacity_kg NUMERIC(10,2),
    chassis_number VARCHAR(40),
    engine_number VARCHAR(40),
    fuel_type VARCHAR(20),
    cost_center_id BIGINT,
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (company_id, vehicle_number)
);

-- vehicle_document: RC book, insurance, fitness, permit and PUC for each vehicle, with expiry dates and scanned copy.
CREATE TABLE vehicle_document (
    vehicle_doc_id BIGSERIAL PRIMARY KEY,
    vehicle_id BIGINT NOT NULL,
    doc_type vehicle_doc_enum NOT NULL,
    doc_number VARCHAR(60) NOT NULL,
    issued_by VARCHAR(150),
    issue_date DATE,
    expiry_date DATE,
    premium_amount NUMERIC(18,2),
    file_url TEXT,
    reminder_days SMALLINT NOT NULL DEFAULT 30,
    UNIQUE (vehicle_id, doc_type, doc_number)
);

-- driver: Drivers (own employees or from a transporter) with licence number, class and expiry.
CREATE TABLE driver (
    driver_id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL,
    employee_id BIGINT,
    transporter_id BIGINT,
    driver_name VARCHAR(150) NOT NULL,
    mobile_number VARCHAR(20) NOT NULL,
    license_number VARCHAR(30) NOT NULL,
    license_class VARCHAR(30),
    license_issue_date DATE,
    license_expiry DATE NOT NULL,
    license_file_url TEXT,
    address VARCHAR(250),
    is_active BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (company_id, license_number)
);

-- shipment: One trip: customer delivery, supplier pickup, internal transfer or direct delivery from a supplier to a customer, with truck, driver, LR, e-way bill, freight, timings and proof of delivery.
CREATE TABLE shipment (
    shipment_id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL,
    branch_id BIGINT NOT NULL,
    fy_id BIGINT NOT NULL,
    shipment_no VARCHAR(40) NOT NULL,
    shipment_date DATE NOT NULL,
    shipment_type shipment_type_enum NOT NULL,
    from_warehouse_id BIGINT,
    from_party_id BIGINT,
    from_address_id BIGINT,
    to_warehouse_id BIGINT,
    to_party_id BIGINT,
    to_address_id BIGINT,
    vehicle_id BIGINT,
    driver_id BIGINT,
    transporter_id BIGINT,
    lr_number VARCHAR(40),
    eway_bill_no VARCHAR(20),
    eway_bill_date DATE,
    eway_valid_upto TIMESTAMPTZ,
    total_packages INTEGER,
    total_weight_kg NUMERIC(12,2),
    freight_amount NUMERIC(18,2) NOT NULL DEFAULT 0,
    freight_paid_by VARCHAR(20) DEFAULT 'COMPANY',
    odometer_start INTEGER,
    odometer_end INTEGER,
    dispatched_at TIMESTAMPTZ,
    expected_at TIMESTAMPTZ,
    delivered_at TIMESTAMPTZ,
    received_by_name VARCHAR(150),
    pod_file_url TEXT,
    status shipment_status_enum NOT NULL DEFAULT 'PLANNED',
    created_by_id BIGINT,
    remarks TEXT,
    UNIQUE (branch_id, fy_id, shipment_no),
    CHECK (shipment_type <> 'INTERNAL_TRANSFER' OR to_warehouse_id IS NOT NULL),
    CHECK (shipment_type <> 'CUSTOMER_DELIVERY' OR to_party_id IS NOT NULL),
    CHECK (shipment_type <> 'DIRECT_DELIVERY' OR (from_party_id IS NOT NULL AND to_party_id IS NOT NULL))
);

-- shipment_document: Bills, orders or transfers carried on the trip.
CREATE TABLE shipment_document (
    shipment_doc_id BIGSERIAL PRIMARY KEY,
    shipment_id BIGINT NOT NULL,
    sales_invoice_id BIGINT,
    sales_order_id BIGINT,
    purchase_order_id BIGINT,
    stock_transfer_id BIGINT,
    sales_return_id BIGINT,
    CHECK ( num_nonnulls(sales_invoice_id, sales_order_id, purchase_order_id, stock_transfer_id, sales_return_id) = 1 )
);

-- shipment_item: Items on the trip with quantity loaded, unloaded, damaged and short.
CREATE TABLE shipment_item (
    shipment_item_id BIGSERIAL PRIMARY KEY,
    shipment_id BIGINT NOT NULL,
    item_id BIGINT NOT NULL,
    packages INTEGER,
    weight_kg NUMERIC(12,2),
    qty_loaded NUMERIC(18,3) NOT NULL DEFAULT 0,
    qty_unloaded NUMERIC(18,3) NOT NULL DEFAULT 0,
    qty_damaged NUMERIC(18,3) NOT NULL DEFAULT 0,
    qty_short NUMERIC(18,3) NOT NULL DEFAULT 0
);

-- shipment_event: Timeline: loading, dispatch, checkpoints, arrival, unloading, delivery, with who did it and loading charges.
CREATE TABLE shipment_event (
    event_id BIGSERIAL PRIMARY KEY,
    shipment_id BIGINT NOT NULL,
    event_type shipment_event_enum NOT NULL,
    event_time TIMESTAMPTZ NOT NULL,
    location VARCHAR(150),
    latitude NUMERIC(10,7),
    longitude NUMERIC(10,7),
    done_by_id BIGINT,
    loader_count SMALLINT,
    loading_charges NUMERIC(12,2) DEFAULT 0,
    photo_url TEXT,
    remarks VARCHAR(250)
);

-- goods_receipt: Goods received at the godown against a purchase order, before or apart from the supplier's bill. Stock is posted from here.
CREATE TABLE goods_receipt (
    grn_id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL,
    branch_id BIGINT NOT NULL,
    fy_id BIGINT NOT NULL,
    grn_no VARCHAR(40) NOT NULL,
    grn_date DATE NOT NULL,
    warehouse_id BIGINT NOT NULL,
    supplier_id BIGINT NOT NULL,
    purchase_order_id BIGINT,
    purchase_invoice_id BIGINT,
    supplier_dc_no VARCHAR(40),
    vehicle_number VARCHAR(20),
    shipment_id BIGINT,
    received_by_id BIGINT,
    status grn_status_enum NOT NULL DEFAULT 'RECEIVED',
    remarks VARCHAR(250),
    UNIQUE (branch_id, fy_id, grn_no)
);

-- goods_receipt_item: Quantity ordered, received, accepted and rejected per item, with quality check by whom and when.
CREATE TABLE goods_receipt_item (
    grn_item_id BIGSERIAL PRIMARY KEY,
    grn_id BIGINT NOT NULL,
    po_item_id BIGINT,
    item_id BIGINT NOT NULL,
    batch_no VARCHAR(40),
    expiry_date DATE,
    qty_ordered NUMERIC(18,3),
    qty_received NUMERIC(18,3) NOT NULL CHECK (qty_received >= 0),
    qty_accepted NUMERIC(18,3) NOT NULL DEFAULT 0,
    qty_rejected NUMERIC(18,3) NOT NULL DEFAULT 0,
    rejection_reason VARCHAR(150),
    rate NUMERIC(18,4),
    qc_by_id BIGINT,
    qc_at TIMESTAMPTZ,
    CHECK (qty_accepted + qty_rejected <= qty_received)
);

-- landed_cost: Freight, unloading, insurance or duty paid on a receipt, to be added to the cost of the goods.
CREATE TABLE landed_cost (
    landed_cost_id BIGSERIAL PRIMARY KEY,
    grn_id BIGINT NOT NULL,
    charge_type landed_charge_enum NOT NULL,
    vendor_party_id BIGINT,
    transporter_id BIGINT,
    bill_no VARCHAR(40),
    amount NUMERIC(18,2) NOT NULL CHECK (amount > 0),
    allocation_basis allocation_basis_enum NOT NULL DEFAULT 'BY_VALUE',
    expense_voucher_id BIGINT,
    is_allocated BOOLEAN NOT NULL DEFAULT FALSE
);

-- landed_cost_allocation: How each extra cost is spread over the received items (by value, quantity or weight).
CREATE TABLE landed_cost_allocation (
    allocation_id BIGSERIAL PRIMARY KEY,
    landed_cost_id BIGINT NOT NULL,
    grn_item_id BIGINT NOT NULL,
    allocated_amount NUMERIC(18,2) NOT NULL,
    per_unit_addition NUMERIC(18,4) NOT NULL,
    UNIQUE (landed_cost_id, grn_item_id)
);

-- e_invoice: E-invoice (IRN, acknowledgement and signed QR code) for B2B bills, credit notes and debit notes.
CREATE TABLE e_invoice (
    e_invoice_id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL,
    document_type VARCHAR(3) NOT NULL CHECK (document_type IN ('INV','CRN','DBN')),
    sales_invoice_id BIGINT,
    sales_return_id BIGINT,
    purchase_return_id BIGINT,
    irn CHAR(64),
    ack_no VARCHAR(20),
    ack_date TIMESTAMPTZ,
    signed_qr_code TEXT,
    signed_payload JSONB,
    status einv_status_enum NOT NULL,
    error_message VARCHAR(300),
    cancelled_at TIMESTAMPTZ,
    cancel_reason VARCHAR(150),
    generated_by_id BIGINT,
    UNIQUE (irn),
    CHECK (num_nonnulls(sales_invoice_id, sales_return_id, purchase_return_id) = 1)
);

-- eway_bill: E-way bills for goods movements over Rs.50,000, including bill-to / ship-to (direct delivery) and branch transfers.
CREATE TABLE eway_bill (
    eway_bill_id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL,
    eway_bill_no VARCHAR(12) NOT NULL UNIQUE,
    generated_at TIMESTAMPTZ NOT NULL,
    valid_upto TIMESTAMPTZ,
    supply_type VARCHAR(10) NOT NULL CHECK (supply_type IN ('OUTWARD','INWARD')),
    sub_type VARCHAR(30) NOT NULL,
    sales_invoice_id BIGINT,
    purchase_invoice_id BIGINT,
    stock_transfer_id BIGINT,
    shipment_id BIGINT,
    from_gstin VARCHAR(15),
    from_pincode VARCHAR(10),
    dispatch_from_party_id BIGINT,
    to_gstin VARCHAR(15),
    to_pincode VARCHAR(10),
    ship_to_party_id BIGINT,
    total_value NUMERIC(18,2) NOT NULL,
    transport_mode VARCHAR(10) NOT NULL DEFAULT 'ROAD',
    vehicle_number VARCHAR(20),
    transporter_id BIGINT,
    transport_doc_no VARCHAR(40),
    distance_km INTEGER,
    status eway_status_enum NOT NULL DEFAULT 'ACTIVE',
    cancelled_at TIMESTAMPTZ,
    cancel_reason VARCHAR(150)
);

-- gst_return_period: Monthly GSTR-1 / GSTR-3B tracker per GSTIN: totals, input credit, tax paid, due date, filing status and ARN.
CREATE TABLE gst_return_period (
    gst_return_id BIGSERIAL PRIMARY KEY,
    company_id BIGINT NOT NULL,
    gstin VARCHAR(15) NOT NULL,
    return_type gst_return_type_enum NOT NULL,
    period_month SMALLINT NOT NULL CHECK (period_month BETWEEN 1 AND 12),
    period_year SMALLINT NOT NULL,
    taxable_value NUMERIC(18,2) NOT NULL DEFAULT 0,
    output_cgst NUMERIC(18,2) NOT NULL DEFAULT 0,
    output_sgst NUMERIC(18,2) NOT NULL DEFAULT 0,
    output_igst NUMERIC(18,2) NOT NULL DEFAULT 0,
    itc_cgst NUMERIC(18,2) NOT NULL DEFAULT 0,
    itc_sgst NUMERIC(18,2) NOT NULL DEFAULT 0,
    itc_igst NUMERIC(18,2) NOT NULL DEFAULT 0,
    tax_paid_cash NUMERIC(18,2) NOT NULL DEFAULT 0,
    late_fee NUMERIC(10,2) NOT NULL DEFAULT 0,
    due_date DATE NOT NULL,
    status gst_return_status_enum NOT NULL DEFAULT 'OPEN',
    filed_on DATE,
    arn VARCHAR(20),
    json_file_url TEXT,
    filed_by_id BIGINT,
    UNIQUE (gstin, return_type, period_year, period_month)
);

-- gstr2b_entry: Supplier bills reported in GSTR-2B, matched to our purchase bills so that input credit is claimed correctly.
CREATE TABLE gstr2b_entry (
    gstr2b_entry_id BIGSERIAL PRIMARY KEY,
    gst_return_id BIGINT,
    supplier_gstin VARCHAR(15) NOT NULL,
    supplier_name VARCHAR(200),
    invoice_no VARCHAR(60) NOT NULL,
    invoice_date DATE NOT NULL,
    taxable_value NUMERIC(18,2) NOT NULL,
    cgst NUMERIC(18,2) NOT NULL DEFAULT 0,
    sgst NUMERIC(18,2) NOT NULL DEFAULT 0,
    igst NUMERIC(18,2) NOT NULL DEFAULT 0,
    match_status match_status_enum NOT NULL DEFAULT 'UNMATCHED',
    matched_purchase_invoice_id BIGINT,
    remarks VARCHAR(250),
    UNIQUE (supplier_gstin, invoice_no, invoice_date)
);

-- Tables from business_schema.pdf pages 101-118 (sections 29-30).

-- shift: Work shifts per branch with timings, grace period, break and weekly off.
CREATE TABLE shift (
    shift_id        BIGSERIAL PRIMARY KEY,
    branch_id       BIGINT NOT NULL,
    shift_code      VARCHAR(20) NOT NULL,
    shift_name      VARCHAR(100) NOT NULL,
    start_time      TIME NOT NULL,
    end_time        TIME NOT NULL,
    grace_minutes   SMALLINT NOT NULL DEFAULT 10,
    break_minutes   SMALLINT NOT NULL DEFAULT 60,
    is_night_shift  BOOLEAN NOT NULL DEFAULT FALSE,
    weekly_off_day  SMALLINT NOT NULL DEFAULT 0 CHECK (weekly_off_day BETWEEN 0 AND 6),
    UNIQUE (branch_id, shift_code)
);

-- employee_shift: Which shift each employee works, with effective dates.
CREATE TABLE employee_shift (
    employee_shift_id  BIGSERIAL PRIMARY KEY,
    employee_id        BIGINT NOT NULL,
    shift_id           BIGINT NOT NULL,
    effective_from     DATE NOT NULL,
    effective_to       DATE,
    UNIQUE (employee_id, effective_from)
);

-- holiday: Holiday calendar, for all branches or one branch.
CREATE TABLE holiday (
    holiday_id    BIGSERIAL PRIMARY KEY,
    company_id    BIGINT NOT NULL,
    branch_id     BIGINT,
    holiday_date  DATE NOT NULL,
    holiday_name  VARCHAR(100) NOT NULL,
    holiday_type  VARCHAR(20) NOT NULL DEFAULT 'NATIONAL',
    UNIQUE (company_id, branch_id, holiday_date)
);

-- attendance_punch: Raw IN/OUT punches from biometric or face-ID devices or the mobile app (with location).
CREATE TABLE attendance_punch (
    punch_id     BIGSERIAL PRIMARY KEY,
    employee_id  BIGINT NOT NULL,
    branch_id    BIGINT NOT NULL,
    punch_time   TIMESTAMPTZ NOT NULL,
    punch_type   punch_type_enum NOT NULL,
    source       attendance_source_enum NOT NULL DEFAULT 'BIOMETRIC',
    device_id    VARCHAR(60),
    latitude     NUMERIC(10,7),
    longitude    NUMERIC(10,7)
);

-- attendance: Daily attendance per employee: shift, in/out time, worked hours, late minutes, overtime and source.
CREATE TABLE attendance (
    attendance_id       BIGSERIAL PRIMARY KEY,
    employee_id         BIGINT NOT NULL,
    branch_id           BIGINT NOT NULL,
    shift_id            BIGINT,
    attendance_date     DATE NOT NULL,
    status              attendance_enum NOT NULL,
    in_time             TIME,
    out_time            TIME,
    worked_hours        NUMERIC(5,2),
    late_minutes        SMALLINT NOT NULL DEFAULT 0,
    early_exit_minutes  SMALLINT NOT NULL DEFAULT 0,
    overtime_hours      NUMERIC(5,2) NOT NULL DEFAULT 0,
    source              attendance_source_enum NOT NULL DEFAULT 'BIOMETRIC',
    marked_by_id        BIGINT,
    remarks             VARCHAR(200),
    UNIQUE (employee_id, attendance_date)
);

-- attendance_monthly: Monthly attendance sheet per employee: present, absent, leave, holidays, week offs, late count, OT and payable days. Locked before payroll.
CREATE TABLE attendance_monthly (
    attendance_monthly_id  BIGSERIAL PRIMARY KEY,
    employee_id            BIGINT NOT NULL,
    branch_id              BIGINT NOT NULL,
    att_month              SMALLINT NOT NULL CHECK (att_month BETWEEN 1 AND 12),
    att_year               SMALLINT NOT NULL,
    calendar_days          SMALLINT NOT NULL,
    present_days           NUMERIC(4,1) NOT NULL DEFAULT 0,
    absent_days            NUMERIC(4,1) NOT NULL DEFAULT 0,
    half_days              NUMERIC(4,1) NOT NULL DEFAULT 0,
    leave_days             NUMERIC(4,1) NOT NULL DEFAULT 0,
    holidays               NUMERIC(4,1) NOT NULL DEFAULT 0,
    week_offs              NUMERIC(4,1) NOT NULL DEFAULT 0,
    late_count             SMALLINT NOT NULL DEFAULT 0,
    overtime_hours         NUMERIC(6,2) NOT NULL DEFAULT 0,
    payable_days           NUMERIC(4,1) NOT NULL DEFAULT 0,
    is_locked              BOOLEAN NOT NULL DEFAULT FALSE,
    approved_by_id         BIGINT,
    UNIQUE (employee_id, att_year, att_month)
);

-- salary_component: Earnings and deductions (Basic, HRA, PF, ESI ...) and the ledger each posts to.
CREATE TABLE salary_component (
    component_id    BIGSERIAL PRIMARY KEY,
    company_id      BIGINT NOT NULL,
    component_code  VARCHAR(20) NOT NULL,
    component_name  VARCHAR(100) NOT NULL,
    component_type  component_type_enum NOT NULL,
    calc_type       calc_type_enum NOT NULL DEFAULT 'FIXED',
    default_value   NUMERIC(18,4) DEFAULT 0,
    is_statutory    BOOLEAN NOT NULL DEFAULT FALSE,
    ledger_id       BIGINT,
    display_order   SMALLINT NOT NULL DEFAULT 1,
    UNIQUE (company_id, component_code)
);

-- employee_salary_structure: Each employee's salary components, with effective date.
CREATE TABLE employee_salary_structure (
    structure_id    BIGSERIAL PRIMARY KEY,
    employee_id     BIGINT NOT NULL,
    component_id    BIGINT NOT NULL,
    effective_from  DATE NOT NULL,
    effective_to    DATE,
    amount          NUMERIC(18,2),
    percent         NUMERIC(7,3),
    UNIQUE (employee_id, component_id, effective_from)
);

-- leave_request: Leave applications and approval.
CREATE TABLE leave_request (
    leave_id        BIGSERIAL PRIMARY KEY,
    employee_id     BIGINT NOT NULL,
    leave_type      VARCHAR(20) NOT NULL,
    from_date       DATE NOT NULL,
    to_date         DATE NOT NULL,
    days            NUMERIC(4,1) NOT NULL,
    reason          VARCHAR(250),
    status          approval_enum NOT NULL DEFAULT 'PENDING',
    approved_by_id  BIGINT,
    CHECK (to_date >= from_date)
);

-- salary_advance: Advances given to employees and their monthly recovery.
CREATE TABLE salary_advance (
    advance_id        BIGSERIAL PRIMARY KEY,
    employee_id       BIGINT NOT NULL,
    advance_date      DATE NOT NULL,
    amount            NUMERIC(18,2) NOT NULL CHECK (amount > 0),
    monthly_recovery  NUMERIC(18,2) NOT NULL,
    recovered_amount  NUMERIC(18,2) NOT NULL DEFAULT 0,
    balance_amount    NUMERIC(18,2) NOT NULL,
    payment_id        BIGINT,
    status            approval_enum NOT NULL DEFAULT 'APPROVED'
);

-- payroll_run: Monthly salary processing per branch; posts one journal voucher.
CREATE TABLE payroll_run (
    payroll_run_id    BIGSERIAL PRIMARY KEY,
    company_id        BIGINT NOT NULL,
    branch_id         BIGINT NOT NULL,
    pay_month         SMALLINT NOT NULL CHECK (pay_month BETWEEN 1 AND 12),
    pay_year          SMALLINT NOT NULL,
    period_start      DATE NOT NULL,
    period_end        DATE NOT NULL,
    working_days      NUMERIC(4,1) NOT NULL,
    total_gross       NUMERIC(18,2) NOT NULL DEFAULT 0,
    total_deductions  NUMERIC(18,2) NOT NULL DEFAULT 0,
    total_net         NUMERIC(18,2) NOT NULL DEFAULT 0,
    status            payroll_status_enum NOT NULL DEFAULT 'DRAFT',
    journal_id        BIGINT,
    approved_by_id    BIGINT,
    UNIQUE (branch_id, pay_year, pay_month)
);

-- payslip: Each employee's pay for the month.
CREATE TABLE payslip (
    payslip_id             BIGSERIAL PRIMARY KEY,
    payroll_run_id         BIGINT NOT NULL,
    employee_id            BIGINT NOT NULL,
    attendance_monthly_id  BIGINT,
    present_days           NUMERIC(4,1) NOT NULL,
    paid_leave_days        NUMERIC(4,1) NOT NULL DEFAULT 0,
    lop_days               NUMERIC(4,1) NOT NULL DEFAULT 0,
    overtime_hours         NUMERIC(5,2) NOT NULL DEFAULT 0,
    gross_earnings         NUMERIC(18,2) NOT NULL,
    total_deductions       NUMERIC(18,2) NOT NULL,
    net_pay                NUMERIC(18,2) NOT NULL,
    payment_id             BIGINT,
    paid_date              DATE,
    UNIQUE (payroll_run_id, employee_id)
);

-- payslip_line: Component-wise break-up of the payslip.
CREATE TABLE payslip_line (
    payslip_line_id  BIGSERIAL PRIMARY KEY,
    payslip_id       BIGINT NOT NULL,
    component_id     BIGINT NOT NULL,
    amount           NUMERIC(18,2) NOT NULL,
    UNIQUE (payslip_id, component_id)
);

-- work_center: Machines or lines where operations are done, with hourly cost.
CREATE TABLE work_center (
    work_center_id    BIGSERIAL PRIMARY KEY,
    branch_id         BIGINT NOT NULL,
    work_center_name  VARCHAR(100) NOT NULL,
    hourly_cost       NUMERIC(12,2) NOT NULL DEFAULT 0,
    cost_center_id    BIGINT,
    UNIQUE (branch_id, work_center_name)
);

-- bom: Bill of materials: recipe for one batch of a product, with labour and overhead per batch.
CREATE TABLE bom (
    bom_id           BIGSERIAL PRIMARY KEY,
    company_id       BIGINT NOT NULL,
    product_item_id  BIGINT NOT NULL,
    bom_code         VARCHAR(30) NOT NULL,
    version_no       SMALLINT NOT NULL DEFAULT 1,
    output_qty       NUMERIC(18,3) NOT NULL CHECK (output_qty > 0),
    labour_cost      NUMERIC(18,2) NOT NULL DEFAULT 0,
    overhead_cost    NUMERIC(18,2) NOT NULL DEFAULT 0,
    is_default       BOOLEAN NOT NULL DEFAULT TRUE,
    is_active        BOOLEAN NOT NULL DEFAULT TRUE,
    remarks          TEXT,
    UNIQUE (company_id, bom_code, version_no)
);

-- bom_item: Raw and packing materials needed per batch, with wastage %.
CREATE TABLE bom_item (
    bom_item_id      BIGSERIAL PRIMARY KEY,
    bom_id           BIGINT NOT NULL,
    raw_item_id      BIGINT NOT NULL,
    qty              NUMERIC(18,3) NOT NULL CHECK (qty > 0),
    unit_id          BIGINT,
    wastage_percent  NUMERIC(6,3) NOT NULL DEFAULT 0,
    UNIQUE (bom_id, raw_item_id)
);

-- bom_operation: Process steps and time per batch.
CREATE TABLE bom_operation (
    operation_id    BIGSERIAL PRIMARY KEY,
    bom_id          BIGINT NOT NULL,
    sequence_no     SMALLINT NOT NULL,
    operation_name  VARCHAR(100) NOT NULL,
    work_center_id  BIGINT,
    time_minutes    NUMERIC(8,2) NOT NULL DEFAULT 0,
    UNIQUE (bom_id, sequence_no)
);

-- production_order: Work order to make a quantity of a product, with raw-material and finished-goods warehouses.
CREATE TABLE production_order (
    production_order_id  BIGSERIAL PRIMARY KEY,
    company_id           BIGINT NOT NULL,
    branch_id            BIGINT NOT NULL,
    fy_id                BIGINT NOT NULL,
    order_no             VARCHAR(40) NOT NULL,
    order_date           DATE NOT NULL,
    product_item_id      BIGINT NOT NULL,
    bom_id               BIGINT NOT NULL,
    planned_qty          NUMERIC(18,3) NOT NULL CHECK (planned_qty > 0),
    produced_qty         NUMERIC(18,3) NOT NULL DEFAULT 0,
    rejected_qty         NUMERIC(18,3) NOT NULL DEFAULT 0,
    rm_warehouse_id      BIGINT NOT NULL,
    fg_warehouse_id      BIGINT NOT NULL,
    sales_order_id       BIGINT,
    planned_start        DATE,
    planned_end          DATE,
    actual_start         DATE,
    actual_end           DATE,
    supervisor_id        BIGINT,
    cost_center_id       BIGINT,
    status               production_status_enum NOT NULL DEFAULT 'PLANNED',
    UNIQUE (branch_id, fy_id, order_no)
);

-- material_issue: Raw material issued from the store to production (or returned).
CREATE TABLE material_issue (
    material_issue_id    BIGSERIAL PRIMARY KEY,
    production_order_id  BIGINT NOT NULL,
    issue_no             VARCHAR(40) NOT NULL UNIQUE,
    issue_date           DATE NOT NULL,
    issue_type           issue_type_enum NOT NULL DEFAULT 'ISSUE',
    warehouse_id         BIGINT NOT NULL,
    issued_by_id         BIGINT,
    received_by_id       BIGINT,
    total_value          NUMERIC(18,2) NOT NULL DEFAULT 0
);

-- material_issue_item: Items issued, required vs issued, with cost.
CREATE TABLE material_issue_item (
    mi_item_id         BIGSERIAL PRIMARY KEY,
    material_issue_id  BIGINT NOT NULL,
    item_id            BIGINT NOT NULL,
    batch_no           VARCHAR(40),
    qty_required       NUMERIC(18,3) NOT NULL,
    qty_issued         NUMERIC(18,3) NOT NULL CHECK (qty_issued > 0),
    rate               NUMERIC(18,4) NOT NULL,
    amount             NUMERIC(18,2) NOT NULL
);

-- production_entry: Finished goods received from production, with batch, dates and full costing.
CREATE TABLE production_entry (
    production_entry_id    BIGSERIAL PRIMARY KEY,
    production_order_id    BIGINT NOT NULL,
    entry_no               VARCHAR(40) NOT NULL UNIQUE,
    entry_date             DATE NOT NULL,
    warehouse_id           BIGINT NOT NULL,
    batch_no               VARCHAR(40),
    mfg_date               DATE,
    expiry_date            DATE,
    material_cost          NUMERIC(18,2) NOT NULL DEFAULT 0,
    labour_cost            NUMERIC(18,2) NOT NULL DEFAULT 0,
    overhead_cost          NUMERIC(18,2) NOT NULL DEFAULT 0,
    total_cost             NUMERIC(18,2) NOT NULL DEFAULT 0,
    unit_cost              NUMERIC(18,4) NOT NULL DEFAULT 0,
    quality_checked_by_id  BIGINT
);

-- production_output: Output lines: main product, by-products and scrap.
CREATE TABLE production_output (
    output_id            BIGSERIAL PRIMARY KEY,
    production_entry_id  BIGINT NOT NULL,
    item_id              BIGINT NOT NULL,
    output_type          output_type_enum NOT NULL DEFAULT 'MAIN_PRODUCT',
    qty                  NUMERIC(18,3) NOT NULL CHECK (qty > 0),
    rate                 NUMERIC(18,4) NOT NULL DEFAULT 0,
    amount               NUMERIC(18,2) NOT NULL DEFAULT 0
);

-- Sections 31-37 (PDF pages 119-159)

-- party_role: The roles a party plays: customer, supplier, student, guardian, patient, passenger, guest, borrower, depositor, policyholder, subscriber, tenant, landlord.
CREATE TABLE party_role (
    party_role_id   BIGSERIAL PRIMARY KEY,
    party_id        BIGINT NOT NULL,                 -- Deleted with parent
    role_code       VARCHAR(30) NOT NULL,            -- CUSTOMER / SUPPLIER / STUDENT / GUARDIAN / PATIENT / PASSENGER / GUEST /
    external_ref    VARCHAR(40),                     -- roll no / UHID / frequent-flyer no / customer id
    since_date      DATE,
    is_active       BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (party_id, role_code)
);

-- party_profile: Personal or company details used by many industries: date of birth, gender, occupation, blood group, plus flexible extra fields.
CREATE TABLE party_profile (
    party_id        BIGINT PRIMARY KEY,              -- Deleted with parent
    party_kind      VARCHAR(15) NOT NULL DEFAULT 'INDIVIDUAL' CHECK (party_kind IN ('INDIVIDUAL','ORGANIZATION')),
    date_of_birth   DATE,
    gender          VARCHAR(10),
    nationality     VARCHAR(50),
    occupation      VARCHAR(100),
    blood_group     VARCHAR(5),
    attributes      JSONB                            -- industry-specific extras
);

-- party_identity_document: KYC and identity documents (PAN, Aadhaar, passport, GSTIN), masked, with verification.
CREATE TABLE party_identity_document (
    identity_doc_id     BIGSERIAL PRIMARY KEY,
    party_id            BIGINT NOT NULL,             -- Deleted with parent
    doc_type            VARCHAR(20) NOT NULL,        -- PAN / AADHAAR / PASSPORT / VOTER_ID / DRIVING_LICENCE / GSTIN / CIN
    doc_number_masked   VARCHAR(40) NOT NULL,        -- e.g. XXXX-XXXX-4821
    issue_date          DATE,
    expiry_date         DATE,
    is_verified         BOOLEAN NOT NULL DEFAULT FALSE,
    verified_by_id      BIGINT,
    verified_at         TIMESTAMPTZ,
    file_url            TEXT,
    UNIQUE (party_id, doc_type)
);

-- party_relationship: Links between parties: guardian, spouse, director, nominee, emergency contact.
CREATE TABLE party_relationship (
    relationship_id         BIGSERIAL PRIMARY KEY,
    party_id                BIGINT NOT NULL,         -- Deleted with parent
    related_party_id        BIGINT NOT NULL,
    relationship            VARCHAR(20) NOT NULL,    -- PARENT / GUARDIAN / SPOUSE / CHILD / EMPLOYER / DIRECTOR / NOMINEE
    is_emergency_contact    BOOLEAN NOT NULL DEFAULT FALSE,
    CHECK (party_id <> related_party_id),
    UNIQUE (party_id, related_party_id, relationship)
);

-- space: Any place: building, room, classroom, ward, bed, hangar, gate, office unit, restaurant table. Replaces the old premises table.
CREATE TABLE space (
    space_id            BIGSERIAL PRIMARY KEY,
    company_id          BIGINT NOT NULL,
    branch_id           BIGINT,
    floor_id            BIGINT,
    parent_space_id     BIGINT,
    space_code          VARCHAR(30) NOT NULL,
    space_name          VARCHAR(150) NOT NULL,
    space_type          VARCHAR(20) NOT NULL,        -- BUILDING / ROOM / CLASSROOM / LAB / WARD / BED / HANGAR / GATE /
    capacity            INTEGER,
    area_sqft           NUMERIC(12,2),
    status              VARCHAR(20) NOT NULL DEFAULT 'AVAILABLE', -- AVAILABLE / OCCUPIED / OUT_OF_SERVICE / BLOCKED
    attributes          JSONB,                       -- bed type, view, AC / non-AC ...
    cost_center_id      BIGINT,
    is_active           BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (company_id, space_code)
);

-- asset: Any equipment: generator, AC, CCTV, truck, aircraft and its engines, medical and network equipment. Replaces the old facility_asset table.
CREATE TABLE asset (
    asset_id            BIGSERIAL PRIMARY KEY,
    company_id          BIGINT NOT NULL,
    branch_id           BIGINT,
    floor_id            BIGINT,
    space_id            BIGINT,
    parent_asset_id     BIGINT,                      -- engine fitted on an aircraft
    asset_code          VARCHAR(30) NOT NULL,
    asset_name          VARCHAR(150) NOT NULL,
    asset_class         VARCHAR(30) NOT NULL,        -- GENERATOR / HVAC / SAFETY / SECURITY / ELECTRICAL / IT / VEHICLE /
    location_detail     VARCHAR(150),
    registration_no     VARCHAR(30),                 -- VT-SLA / TN-09-AB-1234
    vehicle_id          BIGINT,
    item_id             BIGINT,                      -- part number for rotable components
    make_model          VARCHAR(100),
    serial_number       VARCHAR(60),
    purchase_date       DATE,
    purchase_cost       NUMERIC(18,2),
    supplier_party_id   BIGINT,
    warranty_expiry     DATE,
    custodian_id        BIGINT,
    cost_center_id      BIGINT,
    status              asset_status_enum NOT NULL DEFAULT 'ACTIVE',
    attributes          JSONB,
    UNIQUE (company_id, asset_code)
);

-- asset_meter_reading: Running hours, cycles, km or landings, for meter-based maintenance.
CREATE TABLE asset_meter_reading (
    meter_reading_id    BIGSERIAL PRIMARY KEY,
    asset_id            BIGINT NOT NULL,
    meter_type          VARCHAR(15) NOT NULL,        -- HOURS / CYCLES / KM / LANDINGS / UNITS
    reading_date        DATE NOT NULL,
    reading_value       NUMERIC(14,2) NOT NULL,
    delta_since_last    NUMERIC(14,2),
    recorded_by_id      BIGINT,
    UNIQUE (asset_id, meter_type, reading_date)
);

-- credential: Licences and certificates of employees, assets, parties or the company, with expiry: pilot and engineer licences, airworthiness, doctor registration, fire NOC.
CREATE TABLE credential (
    credential_id       BIGSERIAL PRIMARY KEY,
    company_id          BIGINT NOT NULL,
    holder_type         VARCHAR(10) NOT NULL CHECK (holder_type IN ('EMPLOYEE','ASSET','PARTY','COMPANY')),
    employee_id         BIGINT,
    asset_id            BIGINT,
    party_id            BIGINT,
    credential_type     VARCHAR(30) NOT NULL,        -- PILOT_LICENCE / AME_LICENCE / MEDICAL_REGISTRATION / TEACHING_CERT /
    credential_no       VARCHAR(60) NOT NULL,
    issued_by           VARCHAR(150),
    scope               VARCHAR(200),                -- type ratings, endorsements, subjects
    issue_date          DATE,
    expiry_date         DATE,
    file_url            TEXT,
    CHECK (num_nonnulls(employee_id, asset_id, party_id) = CASE WHEN holder_type = 'COMPANY' THEN 0 ELSE 1 END)
);

-- contract: Any agreement over time: AMC, lease (in or out), school enrolment, loan, deposit, insurance policy, SaaS or telecom subscription. Replaces the old amc_contract table.
CREATE TABLE contract (
    contract_id         BIGSERIAL PRIMARY KEY,
    company_id          BIGINT NOT NULL,
    branch_id           BIGINT,
    contract_no         VARCHAR(40) NOT NULL,
    contract_type       contract_type_enum NOT NULL,
    direction           VARCHAR(10) NOT NULL DEFAULT 'SALES' CHECK (direction IN ('SALES','PURCHASE')),
    party_id            BIGINT NOT NULL,
    item_id             BIGINT,                      -- plan / course / loan product / policy product
    space_id            BIGINT,                      -- leased unit / building
    asset_id            BIGINT,                      -- equipment covered (AMC)
    start_date          DATE NOT NULL,
    end_date            DATE,                        -- NULL = open-ended
    billing_frequency   VARCHAR(12) NOT NULL DEFAULT 'MONTHLY',
    quantity            NUMERIC(18,3) NOT NULL DEFAULT 1, -- seats / users / units
    contract_value      NUMERIC(18,2),               -- principal / sum insured / annual value
    rate                NUMERIC(18,4),               -- interest % / price per unit per period
    currency_code       CHAR(3) NOT NULL DEFAULT 'INR',
    auto_renew          BOOLEAN NOT NULL DEFAULT FALSE,
    status              contract_status_enum NOT NULL DEFAULT 'DRAFT',
    terms               JSONB,                       -- EMI, deductible, data cap, deposit, escalation ...
    parent_contract_id  BIGINT,                      -- renewal of
    signed_on           DATE,
    closed_on           DATE,
    cost_center_id      BIGINT,
    CHECK (billing_frequency IN ('ONCE','MONTHLY','QUARTERLY','HALF_YEARLY','YEARLY','PER_TERM','USAGE')),
    UNIQUE (company_id, contract_no)
);

-- contract_party: Other people on a contract: co-applicant, guarantor, nominee, insured member, guardian.
CREATE TABLE contract_party (
    contract_party_id   BIGSERIAL PRIMARY KEY,
    contract_id         BIGINT NOT NULL,             -- Deleted with parent
    party_id            BIGINT NOT NULL,
    role                VARCHAR(20) NOT NULL,        -- PRIMARY / CO_APPLICANT / GUARANTOR / NOMINEE / INSURED_MEMBER / GUARDIAN / USER
    share_percent       NUMERIC(5,2),
    UNIQUE (contract_id, party_id, role)
);

-- billing_schedule: Instalments due: rent, loan EMI (principal and interest), premium, fee term, subscription bill.
CREATE TABLE billing_schedule (
    billing_line_id     BIGSERIAL PRIMARY KEY,
    contract_id         BIGINT NOT NULL,             -- Deleted with parent
    installment_no      INTEGER NOT NULL,
    due_date            DATE NOT NULL,
    period_from         DATE,
    period_to           DATE,
    principal_amount    NUMERIC(18,2) NOT NULL DEFAULT 0,
    interest_amount     NUMERIC(18,2) NOT NULL DEFAULT 0,
    charge_amount       NUMERIC(18,2) NOT NULL DEFAULT 0, -- rent / fee / premium / plan charge / usage
    tax_amount          NUMERIC(18,2) NOT NULL DEFAULT 0,
    total_due           NUMERIC(18,2) NOT NULL,
    paid_amount         NUMERIC(18,2) NOT NULL DEFAULT 0,
    status              VARCHAR(10) NOT NULL DEFAULT 'DUE' CHECK (status IN ('DUE','PARTIAL','PAID','OVERDUE','WAIVED')),
    sales_invoice_id    BIGINT,                      -- bill raised for it
    UNIQUE (contract_id, installment_no)
);

-- usage_record: Metered usage (data, minutes, API calls, users, kWh) and the overage charge.
CREATE TABLE usage_record (
    usage_id            BIGSERIAL PRIMARY KEY,
    contract_id         BIGINT NOT NULL,
    period_from         DATE NOT NULL,
    period_to           DATE NOT NULL,
    metric              VARCHAR(20) NOT NULL,        -- DATA_GB / VOICE_MIN / SMS / API_CALLS / ACTIVE_USERS / KWH / STORAGE_GB
    quantity            NUMERIC(18,3) NOT NULL,
    included_quantity   NUMERIC(18,3) NOT NULL DEFAULT 0,
    overage_rate        NUMERIC(18,6) NOT NULL DEFAULT 0,
    amount              NUMERIC(18,2) NOT NULL DEFAULT 0, -- (quantity - included) x rate, if above 0
    billing_line_id     BIGINT,
    source              VARCHAR(40),
    UNIQUE (contract_id, metric, period_from)
);

-- contract_transaction: The customer's account ledger under a contract: deposits, disbursements, repayments, interest, premiums, claim payouts, security deposits.
CREATE TABLE contract_transaction (
    contract_txn_id     BIGSERIAL PRIMARY KEY,
    contract_id         BIGINT NOT NULL,
    txn_date            DATE NOT NULL,
    value_date          DATE,
    txn_type            VARCHAR(25) NOT NULL,        -- DEPOSIT / WITHDRAWAL / DISBURSEMENT / REPAYMENT_PRINCIPAL /
    amount              NUMERIC(18,2) NOT NULL CHECK (amount > 0),
    balance_after       NUMERIC(18,2),               -- outstanding loan / deposit balance
    billing_line_id     BIGINT,
    payment_id          BIGINT,
    narration           VARCHAR(250)
);

-- claim: Insurance and warranty claims against a contract.
CREATE TABLE claim (
    claim_id            BIGSERIAL PRIMARY KEY,
    company_id          BIGINT NOT NULL,
    claim_no            VARCHAR(30) NOT NULL UNIQUE,
    contract_id         BIGINT NOT NULL,
    claimant_party_id   BIGINT NOT NULL,
    claim_type          VARCHAR(20) NOT NULL,        -- HEALTH / MOTOR / PROPERTY / LIFE / TRAVEL / WARRANTY
    incident_date       DATE NOT NULL,
    reported_date       DATE NOT NULL,
    description         VARCHAR(300),
    amount_claimed      NUMERIC(18,2) NOT NULL,
    amount_approved     NUMERIC(18,2),
    amount_paid         NUMERIC(18,2) NOT NULL DEFAULT 0,
    payee_party_id      BIGINT,                      -- hospital / garage for cashless
    status              VARCHAR(15) NOT NULL DEFAULT 'REGISTERED',
    handled_by_id       BIGINT,
    settled_on          DATE,
    rejection_reason    VARCHAR(200),
    CHECK (status IN ('REGISTERED','UNDER_REVIEW','APPROVED','REJECTED','PAID','CLOSED'))
);

-- maintenance_schedule: Planned maintenance by calendar, by meter (hours, cycles, km) or both.
CREATE TABLE maintenance_schedule (
    schedule_id             BIGSERIAL PRIMARY KEY,
    asset_id                BIGINT NOT NULL,
    task_name               VARCHAR(150) NOT NULL,
    trigger_type            VARCHAR(10) NOT NULL DEFAULT 'CALENDAR' CHECK (trigger_type IN ('CALENDAR','METER','BOTH')),
    frequency_days          SMALLINT,
    meter_type              VARCHAR(15),
    meter_interval          NUMERIC(14,2),
    last_done_date          DATE,
    last_done_meter         NUMERIC(14,2),
    next_due_date           DATE,
    next_due_meter          NUMERIC(14,2),
    assigned_employee_id    BIGINT,
    contract_id             BIGINT,                  -- AMC covering it
    is_active               BOOLEAN NOT NULL DEFAULT TRUE,
    CHECK (trigger_type = 'METER' OR frequency_days IS NOT NULL),
    CHECK (trigger_type = 'CALENDAR' OR (meter_type IS NOT NULL AND meter_interval IS NOT NULL))
);

-- work_order: Complaints, planned jobs and inspections for any asset or space, with priority, vendor or AMC, cost and certified release. Replaces maintenance_request and facility_inspection.
CREATE TABLE work_order (
    work_order_id           BIGSERIAL PRIMARY KEY,
    company_id              BIGINT NOT NULL,
    work_order_no           VARCHAR(30) NOT NULL UNIQUE,
    work_type               work_type_enum NOT NULL DEFAULT 'CORRECTIVE',
    branch_id               BIGINT,
    floor_id                BIGINT,
    space_id                BIGINT,
    asset_id                BIGINT,
    schedule_id             BIGINT,
    parent_work_order_id    BIGINT,                  -- raised from an inspection
    issue_title             VARCHAR(200) NOT NULL,
    priority                priority_enum NOT NULL DEFAULT 'MEDIUM',
    raised_by_id            BIGINT,
    raised_at               TIMESTAMPTZ NOT NULL DEFAULT now(),
    assigned_to_id          BIGINT,
    vendor_party_id         BIGINT,
    contract_id             BIGINT,                  -- AMC / warranty cover
    status                  ticket_status_enum NOT NULL DEFAULT 'OPEN',
    started_at              TIMESTAMPTZ,
    closed_at               TIMESTAMPTZ,
    meter_at_work           NUMERIC(14,2),
    labour_hours            NUMERIC(8,2) NOT NULL DEFAULT 0,
    cost_amount             NUMERIC(18,2) NOT NULL DEFAULT 0,
    resolution              VARCHAR(300),
    released_by_id          BIGINT,                  -- certifying staff
    release_credential_id   BIGINT,                  -- licence used to sign off
    expense_voucher_id      BIGINT
);

-- work_order_task: Checklist steps and inspection results inside a work order.
CREATE TABLE work_order_task (
    task_id             BIGSERIAL PRIMARY KEY,
    work_order_id       BIGINT NOT NULL,             -- Deleted with parent
    sequence_no         SMALLINT NOT NULL,
    description         VARCHAR(200) NOT NULL,
    result              inspection_result_enum,
    done_by_id          BIGINT,
    done_at             TIMESTAMPTZ,
    remarks             VARCHAR(250),
    UNIQUE (work_order_id, sequence_no)
);

-- work_order_part: Spare parts and consumables used, issued from stock, with serial numbers removed and fitted.
CREATE TABLE work_order_part (
    wo_part_id          BIGSERIAL PRIMARY KEY,
    work_order_id       BIGINT NOT NULL,             -- Deleted with parent
    item_id             BIGINT NOT NULL,
    warehouse_id        BIGINT,
    qty                 NUMERIC(18,3) NOT NULL CHECK (qty > 0),
    rate                NUMERIC(18,4) NOT NULL DEFAULT 0,
    amount              NUMERIC(18,2) NOT NULL DEFAULT 0,
    serial_removed      VARCHAR(60),
    serial_installed    VARCHAR(60)
);

-- utility_meter: Electricity, water and DG meters per branch.
CREATE TABLE utility_meter (
    meter_id            BIGSERIAL PRIMARY KEY,
    branch_id           BIGINT NOT NULL,
    utility_type        utility_type_enum NOT NULL,
    meter_number        VARCHAR(40) NOT NULL,        -- EB service no / meter no
    provider_name       VARCHAR(100),
    asset_id            BIGINT,
    UNIQUE (branch_id, meter_number)
);

-- utility_reading: Monthly meter readings, units and bill amounts.
CREATE TABLE utility_reading (
    reading_id          BIGSERIAL PRIMARY KEY,
    meter_id            BIGINT NOT NULL,
    reading_date        DATE NOT NULL,
    previous_reading    NUMERIC(14,2),
    current_reading     NUMERIC(14,2) NOT NULL,
    units_consumed      NUMERIC(14,2),
    bill_no             VARCHAR(40),
    bill_amount         NUMERIC(18,2),
    due_date            DATE,
    expense_voucher_id  BIGINT,
    recorded_by_id      BIGINT,
    UNIQUE (meter_id, reading_date)
);

-- schedule_template: A repeating plan: flight SL101 daily, class 10-A Physics Mon / Wed / Fri, doctor OPD hours.
CREATE TABLE schedule_template (
    template_id         BIGSERIAL PRIMARY KEY,
    company_id          BIGINT NOT NULL,
    branch_id           BIGINT,
    template_code       VARCHAR(30) NOT NULL,
    title               VARCHAR(150) NOT NULL,
    event_type          VARCHAR(20) NOT NULL,        -- FLIGHT / CLASS / APPOINTMENT_SLOT / TRIP / SERVICE_SLOT / EVENT
    item_id             BIGINT,                      -- course / fare product / consultation
    from_location       VARCHAR(60),                 -- route origin
    to_location         VARCHAR(60),
    days_of_week        VARCHAR(7) NOT NULL,         -- digits 1-7 (Mon-Sun), e.g. '135' = Mon, Wed, Fri
    start_time          TIME NOT NULL,
    end_time            TIME NOT NULL,
    slot_minutes        SMALLINT,                    -- for appointment slots
    capacity            INTEGER,
    default_space_id    BIGINT,
    valid_from          DATE NOT NULL,
    valid_to            DATE,
    is_active           BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (company_id, template_code)
);

-- scheduled_event: One dated occurrence: a flight on a date, a lecture, an OPD session, an exam.
CREATE TABLE scheduled_event (
    event_id            BIGSERIAL PRIMARY KEY,
    company_id          BIGINT NOT NULL,
    template_id         BIGINT,                      -- NULL = one-off event
    event_code          VARCHAR(40) NOT NULL,        -- flight no + date / class code + date
    title               VARCHAR(150),
    event_date          DATE NOT NULL,
    start_at            TIMESTAMPTZ NOT NULL,
    end_at              TIMESTAMPTZ NOT NULL,
    actual_start_at     TIMESTAMPTZ,
    actual_end_at       TIMESTAMPTZ,
    space_id            BIGINT,                      -- room / gate
    capacity            INTEGER,
    booked_count        INTEGER NOT NULL DEFAULT 0,
    status              event_status_enum NOT NULL DEFAULT 'SCHEDULED',
    remarks             VARCHAR(250),
    UNIQUE (company_id, event_code),
    CHECK (end_at > start_at)
);

-- event_resource: Who and what is assigned to an event: aircraft, crew, teacher, doctor, room, gate.
CREATE TABLE event_resource (
    event_resource_id   BIGSERIAL PRIMARY KEY,
    event_id            BIGINT NOT NULL,             -- Deleted with parent
    employee_id         BIGINT,
    asset_id            BIGINT,
    space_id            BIGINT,
    vehicle_id          BIGINT,
    resource_role       VARCHAR(20) NOT NULL,        -- CAPTAIN / FIRST_OFFICER / CABIN_CREW / TEACHER / DOCTOR / NURSE /
    CHECK (num_nonnulls(employee_id, asset_id, space_id, vehicle_id) = 1)
);

-- booking: A party reserving a seat, room, bed, slot, table or place (PNR, room booking, appointment, admission, enrolment).
CREATE TABLE booking (
    booking_id          BIGSERIAL PRIMARY KEY,
    company_id          BIGINT NOT NULL,
    branch_id           BIGINT,
    booking_ref         VARCHAR(20) NOT NULL UNIQUE, -- PNR / booking no
    booking_type        VARCHAR(20) NOT NULL,        -- FLIGHT / ROOM_STAY / APPOINTMENT / ADMISSION / CLASS_ENROLLMENT /
    party_id            BIGINT NOT NULL,             -- who booked / pays
    event_id            BIGINT,                      -- event-based (flight, OPD slot)
    space_id            BIGINT,                      -- place-based (room, bed, table)
    start_at            TIMESTAMPTZ NOT NULL,
    end_at              TIMESTAMPTZ,
    channel             order_channel_enum NOT NULL DEFAULT 'STORE',
    status              booking_status_enum NOT NULL DEFAULT 'CONFIRMED',
    total_amount        NUMERIC(18,2) NOT NULL DEFAULT 0,
    advance_paid        NUMERIC(18,2) NOT NULL DEFAULT 0,
    contract_id         BIGINT,                      -- enrolment / insurance cover
    sales_order_id      BIGINT,
    special_requests    VARCHAR(250),
    created_by_id       BIGINT,
    created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    CHECK (end_at IS NULL OR end_at > start_at)
);

-- booking_line: Each traveller, guest or service in a booking, with seat or room and price.
CREATE TABLE booking_line (
    booking_line_id     BIGSERIAL PRIMARY KEY,
    booking_id          BIGINT NOT NULL,             -- Deleted with parent
    guest_party_id      BIGINT,
    guest_name          VARCHAR(150),
    item_id             BIGINT,                      -- fare class / room type / service
    space_id            BIGINT,                      -- assigned room / bed
    seat_or_unit_no     VARCHAR(10),
    qty                 NUMERIC(10,2) NOT NULL DEFAULT 1, -- nights / sessions
    rate                NUMERIC(18,2) NOT NULL DEFAULT 0,
    amount              NUMERIC(18,2) NOT NULL DEFAULT 0,
    status              booking_status_enum NOT NULL DEFAULT 'CONFIRMED'
);

-- event_attendance: Who actually came: class attendance, flight check-in and boarding, OPD arrival.
CREATE TABLE event_attendance (
    event_attendance_id BIGSERIAL PRIMARY KEY,
    event_id            BIGINT NOT NULL,
    party_id            BIGINT NOT NULL,
    booking_line_id     BIGINT,
    status              VARCHAR(12) NOT NULL,        -- PRESENT / ABSENT / LATE / EXCUSED / CHECKED_IN / BOARDED / NO_SHOW
    marked_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    marked_by_id        BIGINT,
    remarks             VARCHAR(200),
    UNIQUE (event_id, party_id)
);

-- case_record: A file opened for a party: patient visit, admission, loan application, support ticket, complaint.
CREATE TABLE case_record (
    case_id             BIGSERIAL PRIMARY KEY,
    company_id          BIGINT NOT NULL,
    branch_id           BIGINT,
    case_no             VARCHAR(30) NOT NULL UNIQUE,
    case_type           VARCHAR(25) NOT NULL,        -- MEDICAL_ENCOUNTER / ADMISSION / LOAN_APPLICATION / UNDERWRITING /
    party_id            BIGINT NOT NULL,
    booking_id          BIGINT,
    contract_id         BIGINT,
    assigned_to_id      BIGINT,
    priority            priority_enum NOT NULL DEFAULT 'MEDIUM',
    status              VARCHAR(12) NOT NULL DEFAULT 'OPEN' CHECK (status IN ('OPEN','IN_PROGRESS','ON_HOLD','CLOSED')),
    summary             VARCHAR(300),
    opened_at           TIMESTAMPTZ NOT NULL DEFAULT now(),
    closed_at           TIMESTAMPTZ
);

-- case_entry: Entries in the file: notes, observations, diagnosis codes, prescriptions, procedures, decisions.
CREATE TABLE case_entry (
    case_entry_id       BIGSERIAL PRIMARY KEY,
    case_id             BIGINT NOT NULL,             -- Deleted with parent
    entry_type          VARCHAR(15) NOT NULL,        -- NOTE / OBSERVATION / DIAGNOSIS / PRESCRIPTION / PROCEDURE / DECISION / DOCUMENT
    code_system         VARCHAR(15),                 -- ICD-10 / CPT / INTERNAL
    code                VARCHAR(20),
    description         VARCHAR(300) NOT NULL,
    item_id             BIGINT,                      -- medicine / service given
    qty                 NUMERIC(10,2),
    instructions        VARCHAR(250),
    recorded_by_id      BIGINT,
    recorded_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- assessment: Something measured: exam, unit test, lab test, credit check.
CREATE TABLE assessment (
    assessment_id       BIGSERIAL PRIMARY KEY,
    company_id          BIGINT NOT NULL,
    assessment_type     VARCHAR(15) NOT NULL,        -- EXAM / UNIT_TEST / LAB_TEST / HEALTH_CHECK / CREDIT_CHECK / SURVEY
    title               VARCHAR(150) NOT NULL,
    item_id             BIGINT,                      -- course / test
    event_id            BIGINT,
    assessment_date     DATE NOT NULL,
    max_score           NUMERIC(8,2),
    pass_score          NUMERIC(8,2)
);

-- assessment_result: Results per party and parameter: marks, lab values with reference ranges, scores.
CREATE TABLE assessment_result (
    result_id           BIGSERIAL PRIMARY KEY,
    assessment_id       BIGINT NOT NULL,
    party_id            BIGINT NOT NULL,
    case_id             BIGINT,
    parameter           VARCHAR(100) NOT NULL,       -- subject / test parameter
    value_numeric       NUMERIC(14,3),
    value_text          VARCHAR(100),
    unit                VARCHAR(20),
    reference_range     VARCHAR(40),
    grade               VARCHAR(5),
    result_flag         VARCHAR(10),                 -- PASS / FAIL / NORMAL / LOW / HIGH / CRITICAL
    recorded_by_id      BIGINT,
    recorded_at         TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (assessment_id, party_id, parameter)
);

-- item_branch_listing: YES / NO per item per branch: sold at the shop counter, sold online, with branch-wise store and online price, order limits and featured flag.
CREATE TABLE item_branch_listing (
    listing_id          BIGSERIAL PRIMARY KEY,
    item_id             BIGINT NOT NULL,
    branch_id           BIGINT NOT NULL,
    is_listed_in_store  BOOLEAN NOT NULL DEFAULT TRUE,   -- YES / NO at the shop counter
    is_listed_online    BOOLEAN NOT NULL DEFAULT FALSE,  -- YES / NO on website / app
    store_price         NUMERIC(18,4),               -- branch price (NULL = item.retail_rate)
    online_price        NUMERIC(18,4),
    online_mrp          NUMERIC(18,4),
    min_order_qty       NUMERIC(18,3) NOT NULL DEFAULT 1,
    max_order_qty       NUMERIC(18,3),
    show_out_of_stock   BOOLEAN NOT NULL DEFAULT TRUE,
    is_featured         BOOLEAN NOT NULL DEFAULT FALSE,
    listed_from         DATE,
    listed_to           DATE,
    updated_by_id       BIGINT,
    updated_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
    UNIQUE (item_id, branch_id)
);

-- item_image: Product photos for the website and app.
CREATE TABLE item_image (
    image_id            BIGSERIAL PRIMARY KEY,
    item_id             BIGINT NOT NULL,             -- Deleted with parent
    image_url           TEXT NOT NULL,
    alt_text            VARCHAR(150),
    sort_order          SMALLINT NOT NULL DEFAULT 1,
    is_primary          BOOLEAN NOT NULL DEFAULT FALSE
);

-- branch_delivery_area: Pincodes each branch delivers to, with delivery charge, free-delivery limit and minimum order.
CREATE TABLE branch_delivery_area (
    delivery_area_id    BIGSERIAL PRIMARY KEY,
    branch_id           BIGINT NOT NULL,
    pincode             VARCHAR(15) NOT NULL,
    area_name           VARCHAR(100),
    delivery_charge     NUMERIC(10,2) NOT NULL DEFAULT 0,
    free_above_amount   NUMERIC(18,2),
    min_order_amount    NUMERIC(18,2) NOT NULL DEFAULT 0,
    delivery_days       SMALLINT NOT NULL DEFAULT 1,
    is_active           BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (branch_id, pincode)
);

-- online_customer_account: Online login for a customer (linked to party, which holds the customer's details and addresses).
CREATE TABLE online_customer_account (
    account_id          BIGSERIAL PRIMARY KEY,
    party_id            BIGINT NOT NULL UNIQUE,
    login_mobile        VARCHAR(20) NOT NULL UNIQUE,
    login_email         VARCHAR(150) UNIQUE,
    password_hash       VARCHAR(255),                -- never store plain passwords; NULL = OTP-only login
    mobile_verified     BOOLEAN NOT NULL DEFAULT FALSE,
    email_verified      BOOLEAN NOT NULL DEFAULT FALSE,
    preferred_branch_id BIGINT,
    default_address_id  BIGINT,
    marketing_opt_in    BOOLEAN NOT NULL DEFAULT FALSE,
    registered_at       TIMESTAMPTZ NOT NULL DEFAULT now(),
    last_login_at       TIMESTAMPTZ,
    status              account_status_enum NOT NULL DEFAULT 'ACTIVE'
);

-- coupon: Discount coupons, for all branches or one branch.
CREATE TABLE coupon (
    coupon_id                   BIGSERIAL PRIMARY KEY,
    company_id                  BIGINT NOT NULL,
    coupon_code                 VARCHAR(30) NOT NULL,
    description                 VARCHAR(200),
    discount_type               discount_type_enum NOT NULL, -- PERCENT / AMOUNT
    discount_value              NUMERIC(18,4) NOT NULL,
    max_discount                NUMERIC(18,2),
    min_order_amount            NUMERIC(18,2) NOT NULL DEFAULT 0,
    branch_id                   BIGINT,              -- NULL = all branches
    valid_from                  DATE NOT NULL,
    valid_to                    DATE NOT NULL,
    usage_limit_total           INTEGER,
    usage_limit_per_customer    SMALLINT NOT NULL DEFAULT 1,
    is_active                   BOOLEAN NOT NULL DEFAULT TRUE,
    UNIQUE (company_id, coupon_code)
);

-- cart: Each customer's shopping cart (or a guest's), with branch, coupon, delivery address and status. At checkout it becomes a sales order.
CREATE TABLE cart (
    cart_id                     BIGSERIAL PRIMARY KEY,
    account_id                  BIGINT,
    guest_session_id            VARCHAR(64),
    branch_id                   BIGINT NOT NULL,     -- branch serving this cart
    channel                     order_channel_enum NOT NULL DEFAULT 'ONLINE_WEB',
    coupon_id                   BIGINT,
    delivery_address_id         BIGINT,
    fulfillment_type            fulfillment_enum NOT NULL DEFAULT 'DELIVERY',
    status                      cart_status_enum NOT NULL DEFAULT 'ACTIVE',
    created_at                  TIMESTAMPTZ NOT NULL DEFAULT now(),
    updated_at                  TIMESTAMPTZ NOT NULL DEFAULT now(),
    converted_sales_order_id    BIGINT,
    CHECK (account_id IS NOT NULL OR guest_session_id IS NOT NULL)
);

-- cart_item: Items in the cart with quantity and price at the time they were added; can be saved for later.
CREATE TABLE cart_item (
    cart_item_id        BIGSERIAL PRIMARY KEY,
    cart_id             BIGINT NOT NULL,             -- Deleted with parent
    item_id             BIGINT NOT NULL,
    qty                 NUMERIC(18,3) NOT NULL CHECK (qty > 0),
    unit_price          NUMERIC(18,4) NOT NULL,      -- online price when added
    added_at            TIMESTAMPTZ NOT NULL DEFAULT now(),
    is_saved_for_later  BOOLEAN NOT NULL DEFAULT FALSE,
    UNIQUE (cart_id, item_id)
);

-- online_payment_transaction: Payment gateway attempts for online orders (success, failure, refund), linked to the receipt voucher.
CREATE TABLE online_payment_transaction (
    txn_id              BIGSERIAL PRIMARY KEY,
    sales_order_id      BIGINT NOT NULL,
    gateway             VARCHAR(30) NOT NULL,        -- RAZORPAY / PAYU / COD
    gateway_order_id    VARCHAR(60),
    gateway_txn_id      VARCHAR(60),
    method              VARCHAR(20),                 -- UPI / CARD / NETBANKING / WALLET / COD
    amount              NUMERIC(18,2) NOT NULL,
    status              txn_status_enum NOT NULL DEFAULT 'INITIATED',
    initiated_at        TIMESTAMPTZ NOT NULL DEFAULT now(),
    completed_at        TIMESTAMPTZ,
    refund_amount       NUMERIC(18,2) NOT NULL DEFAULT 0,
    payment_id          BIGINT,                      -- receipt voucher in accounts
    failure_reason      VARCHAR(200)
);

-- online_order_status_history: Order tracking timeline shown to the customer: placed, paid, packed, out for delivery, delivered.
CREATE TABLE online_order_status_history (
    status_id           BIGSERIAL PRIMARY KEY,
    sales_order_id      BIGINT NOT NULL,
    status              online_status_enum NOT NULL,
    status_time         TIMESTAMPTZ NOT NULL DEFAULT now(),
    changed_by_id       BIGINT,                      -- NULL = customer / system
    shipment_id         BIGINT,
    note                VARCHAR(250),
    notify_customer     BOOLEAN NOT NULL DEFAULT TRUE
);

-- Table descriptions
COMMENT ON TABLE company IS 'Master record of the business: legal name, tax number (GSTIN), address and currency.';
COMMENT ON TABLE financial_year IS 'Accounting years. Every transaction is tagged with its year so numbering restarts each year.';
COMMENT ON TABLE branch IS 'Each location of the company. All transactions carry branch_id, so every report can be run per branch or combined.';
COMMENT ON TABLE document_series IS 'Automatic numbering per branch, year and document type (e.g. CHN/SI/26-27/0001).';
COMMENT ON TABLE account_group IS 'Ledger groups such as Capital Account, Indirect Expenses, Indirect Income, Sundry Debtors.';
COMMENT ON TABLE ledger IS 'Every account: expenses (Rent, Staff Welfare), income (Bank Interest), capital, cash per branch, bank accounts, customers, suppliers, taxes, salary.';
COMMENT ON TABLE cost_category IS 'Ways of slicing cost: Branches, Departments, Vehicles (add Projects etc. as needed).';
COMMENT ON TABLE cost_center IS 'Cost centres under each category. Expense lines, journal lines, employees, vehicles and production orders point to them; splits go to cost_allocation (Cost Allocation section).';
COMMENT ON TABLE branch_floor IS 'Floors of each branch (ground floor retail, first floor wholesale). Used to track where each bill was made.';
COMMENT ON TABLE billing_counter IS 'Billing counters / POS terminals on each floor.';
COMMENT ON TABLE department_category IS 'Groups of departments: Front Office, Back Office, Operations, Support Services.';
COMMENT ON TABLE department IS 'Departments, each in a department category, optionally under a parent department and tied to a cost centre.';
COMMENT ON TABLE employee_category IS 'Employee categories (Management, Staff, Workers, Contract Labour) with OT, PF and ESI rules.';
COMMENT ON TABLE designation IS 'Job titles.';
COMMENT ON TABLE employee IS 'Employee master, branch-wise: branch, floor, department, designation, employee category, manager, cost centre, statutory numbers and salary bank account.';
COMMENT ON TABLE branch_department IS 'Which departments run at each branch, who heads them and the sanctioned headcount.';
COMMENT ON TABLE employee_branch_history IS 'History of employee transfers between branches.';
COMMENT ON TABLE warehouse IS 'Godowns and stores. A branch can have several (main godown, factory store, damaged-goods store), plus a virtual TRANSIT warehouse for direct deliveries.';
COMMENT ON TABLE app_user IS 'Login accounts. Most are employees; outsiders such as the auditor have no employee record. Works with its own passwords or with Supabase Auth (auth_user_id).';
COMMENT ON TABLE role IS 'Job roles with limits: highest discount without approval and highest cash payment.';
COMMENT ON TABLE permission IS 'Every action that can be allowed: module + action (view, create, edit, cancel, approve, export ...).';
COMMENT ON TABLE role_permission IS 'Which permissions each role has.';
COMMENT ON TABLE user_role IS 'Which role a user has in which branch (NULL branch = all branches), with validity dates.';
COMMENT ON TABLE user_branch_access IS 'Branches a user can switch to in the app, and the one that opens by default.';
COMMENT ON TABLE user_login_log IS 'Every login attempt, successful or failed, with device and IP address.';
COMMENT ON TABLE pos_session IS 'Cash drawer session per billing counter: opening cash, expected vs counted cash at close, excess or short, verification.';
COMMENT ON TABLE pos_cash_denomination IS 'Note-by-note cash count at opening and closing.';
COMMENT ON TABLE party IS 'Customers and suppliers in one table, with mobile number, tax number, PAN, credit limit and their own ledger.';
COMMENT ON TABLE party_address IS 'Billing and shipping addresses. The state code decides CGST+SGST (same state) or IGST (other state).';
COMMENT ON TABLE unit IS 'Units of measure.';
COMMENT ON TABLE tax_rate IS 'GST slabs.';
COMMENT ON TABLE product_category IS 'Product categories for the shop and website menu (Groceries > Rice & Grains ...).';
COMMENT ON TABLE item IS 'Products with item type (trading, raw material, packing, finished good), HSN code, tax rate and separate purchase, wholesale and retail rates.';
COMMENT ON TABLE sales_order IS 'Customer order header, per branch. is_direct_delivery marks orders the supplier ships straight to the customer. order_channel says whether it came from the shop, website, app, phone or WhatsApp; online orders also store delivery slot, delivery charge and coupon.';
COMMENT ON TABLE sales_order_item IS 'Ordered items. invoiced_qty tracks how much has been billed, so one order can be invoiced in parts.';
COMMENT ON TABLE purchase_order IS 'Order placed with a supplier, per branch. For a direct delivery it names the customer to ship to (ship_to_party_id) and the sales order it serves.';
COMMENT ON TABLE purchase_order_item IS 'Ordered items. received_qty tracks how much has been billed by the supplier.';
COMMENT ON TABLE purchase_invoice IS 'Supplier bill. For a direct delivery it is booked into the TRANSIT warehouse and names the customer who received the goods. Records the receiving warehouse and the employee and floor that entered it. Links to the purchase order, stores the supplier''s own bill number, line and bill-level discounts, CGST/SGST/IGST and round-off. A bill without discount simply has discount type NONE and zero amounts.';
COMMENT ON TABLE purchase_invoice_item IS 'Item break-up of the bill, each line optionally linked to its purchase order line.';
COMMENT ON TABLE sales_invoice IS 'Customer bill. invoice_type = WHOLESALE or RETAIL. Links to the sales order; supports walk-in retail customers, line and bill discounts, taxes and round-off. For a direct delivery it links to the purchase invoice and stores the supplier as dispatch-from (for the e-way bill). Also records who billed it, the salesperson, floor, counter, warehouse and cost centre.';
COMMENT ON TABLE sales_invoice_item IS 'Item break-up of the bill, each line optionally linked to its sales order line.';
COMMENT ON TABLE purchase_return IS 'Debit note to a supplier. return_type FULL = whole bill returned (bill to bill), PARTIAL = some items or quantity.';
COMMENT ON TABLE purchase_return_item IS 'Returned items, each linked to the original purchase invoice line.';
COMMENT ON TABLE sales_return IS 'Credit note to a customer. return_type FULL (bill to bill) or PARTIAL.';
COMMENT ON TABLE sales_return_item IS 'Returned items, each linked to the original sales invoice line.';
COMMENT ON TABLE payment IS 'One table for money received (RECEIPT), money paid (PAYMENT) and CONTRA (cash to bank, bank to cash). Money moves from from_ledger_id to to_ledger_id.';
COMMENT ON TABLE payment_allocation IS 'Links a payment to one or more bills. This gives single-bill, multi-bill, part payment and several part payments of one bill. Any amount not allocated is an advance.';
COMMENT ON TABLE invoice_payment_split IS 'How a counter bill was paid: one bill can be split across cash, UPI, card and so on, linked to the POS session.';
COMMENT ON TABLE expense_voucher IS 'Daily expense entry paid from a branch''s cash (or bank).';
COMMENT ON TABLE expense_voucher_line IS 'Expense break-up across ledgers (Tea/Staff Welfare, Travel, Rent ...).';
COMMENT ON TABLE cash_day_close IS 'End-of-day cash count per branch, compared with the book balance.';
COMMENT ON TABLE journal_voucher IS 'Journal entries. journal_type BRANCH_TRANSFER records money (or stock) moved from one branch to another.';
COMMENT ON TABLE journal_line IS 'Debit/credit lines. Each line has its own branch_id (and optional cost centre), so one voucher updates the books of both branches through Inter-Branch ledgers.';
COMMENT ON TABLE ledger_entry IS 'Every voucher above writes balanced debit/credit rows here. Ledger statements, cash book, trial balance and profit & loss all read from this table.';
COMMENT ON TABLE cost_allocation IS 'Splits a ledger posting across cost centres (for example rent 60% Sales / 40% Warehouse).';
COMMENT ON TABLE bank_statement IS 'Imported bank statement for a bank ledger and period.';
COMMENT ON TABLE bank_statement_line IS 'Each statement line, matched to the bank-side posting in our books (or left unmatched).';
COMMENT ON TABLE bank_reconciliation IS 'Month-end reconciliation: balance as per books, adjusted for items not yet in the bank or not yet in the books, equals balance as per bank.';
COMMENT ON TABLE cheque_register IS 'Every cheque issued or received: post-dated, in hand, deposited, cleared, bounced (with reason and charges), replaced.';
COMMENT ON TABLE document_activity_log IS 'Every create / edit / approve / print / cancel of a bill, with employee, branch, floor, counter and time. Edits keep old and new values.';
COMMENT ON TABLE stock_ledger IS 'Every stock movement in or out of a warehouse: purchases, sales, returns, transfers, material issue and production.';
COMMENT ON TABLE stock_transfer IS 'Company-internal transfer of goods from one warehouse to another (same or other branch).';
COMMENT ON TABLE stock_transfer_item IS 'Items sent and received on the transfer, including damage.';
COMMENT ON TABLE stock_count IS 'Physical stock check of a warehouse (full, cycle or spot), with who counted and who approved.';
COMMENT ON TABLE stock_count_item IS 'Book quantity vs counted quantity per item; the difference is calculated automatically.';
COMMENT ON TABLE stock_adjustment IS 'Approved stock write-off or write-up, from a count or on its own, posted to accounts.';
COMMENT ON TABLE stock_adjustment_item IS 'Items adjusted with reason: damage, expiry, shortage, excess, theft, free sample.';
COMMENT ON TABLE transporter IS 'Outside transport companies (for hired trucks and freight bills).';
COMMENT ON TABLE vehicle IS 'Own and hired vehicles, with capacity and cost centre for running costs.';
COMMENT ON TABLE vehicle_document IS 'RC book, insurance, fitness, permit and PUC for each vehicle, with expiry dates and scanned copy.';
COMMENT ON TABLE driver IS 'Drivers (own employees or from a transporter) with licence number, class and expiry.';
COMMENT ON TABLE shipment IS 'One trip: customer delivery, supplier pickup, internal transfer or direct delivery from a supplier to a customer, with truck, driver, LR, e-way bill, freight, timings and proof of delivery.';
COMMENT ON TABLE shipment_document IS 'Bills, orders or transfers carried on the trip.';
COMMENT ON TABLE shipment_item IS 'Items on the trip with quantity loaded, unloaded, damaged and short.';
COMMENT ON TABLE shipment_event IS 'Timeline: loading, dispatch, checkpoints, arrival, unloading, delivery, with who did it and loading charges.';
COMMENT ON TABLE goods_receipt IS 'Goods received at the godown against a purchase order, before or apart from the supplier''s bill. Stock is posted from here.';
COMMENT ON TABLE goods_receipt_item IS 'Quantity ordered, received, accepted and rejected per item, with quality check by whom and when.';
COMMENT ON TABLE landed_cost IS 'Freight, unloading, insurance or duty paid on a receipt, to be added to the cost of the goods.';
COMMENT ON TABLE landed_cost_allocation IS 'How each extra cost is spread over the received items (by value, quantity or weight).';
COMMENT ON TABLE e_invoice IS 'E-invoice (IRN, acknowledgement and signed QR code) for B2B bills, credit notes and debit notes.';
COMMENT ON TABLE eway_bill IS 'E-way bills for goods movements over Rs.50,000, including bill-to / ship-to (direct delivery) and branch transfers.';
COMMENT ON TABLE gst_return_period IS 'Monthly GSTR-1 / GSTR-3B tracker per GSTIN: totals, input credit, tax paid, due date, filing status and ARN.';
COMMENT ON TABLE gstr2b_entry IS 'Supplier bills reported in GSTR-2B, matched to our purchase bills so that input credit is claimed correctly.';
COMMENT ON TABLE shift IS 'Work shifts per branch with timings, grace period, break and weekly off.';
COMMENT ON TABLE employee_shift IS 'Which shift each employee works, with effective dates.';
COMMENT ON TABLE holiday IS 'Holiday calendar, for all branches or one branch.';
COMMENT ON TABLE attendance_punch IS 'Raw IN/OUT punches from biometric or face-ID devices or the mobile app (with location).';
COMMENT ON TABLE attendance IS 'Daily attendance per employee: shift, in/out time, worked hours, late minutes, overtime and source.';
COMMENT ON TABLE attendance_monthly IS 'Monthly attendance sheet per employee: present, absent, leave, holidays, week offs, late count, OT and payable days. Locked before payroll.';
COMMENT ON TABLE salary_component IS 'Earnings and deductions (Basic, HRA, PF, ESI ...) and the ledger each posts to.';
COMMENT ON TABLE employee_salary_structure IS 'Each employee''s salary components, with effective date.';
COMMENT ON TABLE leave_request IS 'Leave applications and approval.';
COMMENT ON TABLE salary_advance IS 'Advances given to employees and their monthly recovery.';
COMMENT ON TABLE payroll_run IS 'Monthly salary processing per branch; posts one journal voucher.';
COMMENT ON TABLE payslip IS 'Each employee''s pay for the month.';
COMMENT ON TABLE payslip_line IS 'Component-wise break-up of the payslip.';
COMMENT ON TABLE work_center IS 'Machines or lines where operations are done, with hourly cost.';
COMMENT ON TABLE bom IS 'Bill of materials: recipe for one batch of a product, with labour and overhead per batch.';
COMMENT ON TABLE bom_item IS 'Raw and packing materials needed per batch, with wastage %.';
COMMENT ON TABLE bom_operation IS 'Process steps and time per batch.';
COMMENT ON TABLE production_order IS 'Work order to make a quantity of a product, with raw-material and finished-goods warehouses.';
COMMENT ON TABLE material_issue IS 'Raw material issued from the store to production (or returned).';
COMMENT ON TABLE material_issue_item IS 'Items issued, required vs issued, with cost.';
COMMENT ON TABLE production_entry IS 'Finished goods received from production, with batch, dates and full costing.';
COMMENT ON TABLE production_output IS 'Output lines: main product, by-products and scrap.';
COMMENT ON TABLE party_role IS 'The roles a party plays: customer, supplier, student, guardian, patient, passenger, guest, borrower, depositor, policyholder, subscriber, tenant, landlord.';
COMMENT ON TABLE party_profile IS 'Personal or company details used by many industries: date of birth, gender, occupation, blood group, plus flexible extra fields.';
COMMENT ON TABLE party_identity_document IS 'KYC and identity documents (PAN, Aadhaar, passport, GSTIN), masked, with verification.';
COMMENT ON TABLE party_relationship IS 'Links between parties: guardian, spouse, director, nominee, emergency contact.';
COMMENT ON TABLE space IS 'Any place: building, room, classroom, ward, bed, hangar, gate, office unit, restaurant table. Replaces the old premises table.';
COMMENT ON TABLE asset IS 'Any equipment: generator, AC, CCTV, truck, aircraft and its engines, medical and network equipment. Replaces the old facility_asset table.';
COMMENT ON TABLE asset_meter_reading IS 'Running hours, cycles, km or landings, for meter-based maintenance.';
COMMENT ON TABLE credential IS 'Licences and certificates of employees, assets, parties or the company, with expiry: pilot and engineer licences, airworthiness, doctor registration, fire NOC.';
COMMENT ON TABLE contract IS 'Any agreement over time: AMC, lease (in or out), school enrolment, loan, deposit, insurance policy, SaaS or telecom subscription. Replaces the old amc_contract table.';
COMMENT ON TABLE contract_party IS 'Other people on a contract: co-applicant, guarantor, nominee, insured member, guardian.';
COMMENT ON TABLE billing_schedule IS 'Instalments due: rent, loan EMI (principal and interest), premium, fee term, subscription bill.';
COMMENT ON TABLE usage_record IS 'Metered usage (data, minutes, API calls, users, kWh) and the overage charge.';
COMMENT ON TABLE contract_transaction IS 'The customer''s account ledger under a contract: deposits, disbursements, repayments, interest, premiums, claim payouts, security deposits.';
COMMENT ON TABLE claim IS 'Insurance and warranty claims against a contract.';
COMMENT ON TABLE maintenance_schedule IS 'Planned maintenance by calendar, by meter (hours, cycles, km) or both.';
COMMENT ON TABLE work_order IS 'Complaints, planned jobs and inspections for any asset or space, with priority, vendor or AMC, cost and certified release. Replaces maintenance_request and facility_inspection.';
COMMENT ON TABLE work_order_task IS 'Checklist steps and inspection results inside a work order.';
COMMENT ON TABLE work_order_part IS 'Spare parts and consumables used, issued from stock, with serial numbers removed and fitted.';
COMMENT ON TABLE utility_meter IS 'Electricity, water and DG meters per branch.';
COMMENT ON TABLE utility_reading IS 'Monthly meter readings, units and bill amounts.';
COMMENT ON TABLE schedule_template IS 'A repeating plan: flight SL101 daily, class 10-A Physics Mon / Wed / Fri, doctor OPD hours.';
COMMENT ON TABLE scheduled_event IS 'One dated occurrence: a flight on a date, a lecture, an OPD session, an exam.';
COMMENT ON TABLE event_resource IS 'Who and what is assigned to an event: aircraft, crew, teacher, doctor, room, gate.';
COMMENT ON TABLE booking IS 'A party reserving a seat, room, bed, slot, table or place (PNR, room booking, appointment, admission, enrolment).';
COMMENT ON TABLE booking_line IS 'Each traveller, guest or service in a booking, with seat or room and price.';
COMMENT ON TABLE event_attendance IS 'Who actually came: class attendance, flight check-in and boarding, OPD arrival.';
COMMENT ON TABLE case_record IS 'A file opened for a party: patient visit, admission, loan application, support ticket, complaint.';
COMMENT ON TABLE case_entry IS 'Entries in the file: notes, observations, diagnosis codes, prescriptions, procedures, decisions.';
COMMENT ON TABLE assessment IS 'Something measured: exam, unit test, lab test, credit check.';
COMMENT ON TABLE assessment_result IS 'Results per party and parameter: marks, lab values with reference ranges, scores.';
COMMENT ON TABLE item_branch_listing IS 'YES / NO per item per branch: sold at the shop counter, sold online, with branch-wise store and online price, order limits and featured flag.';
COMMENT ON TABLE item_image IS 'Product photos for the website and app.';
COMMENT ON TABLE branch_delivery_area IS 'Pincodes each branch delivers to, with delivery charge, free-delivery limit and minimum order.';
COMMENT ON TABLE online_customer_account IS 'Online login for a customer (linked to party, which holds the customer''s details and addresses).';
COMMENT ON TABLE coupon IS 'Discount coupons, for all branches or one branch.';
COMMENT ON TABLE cart IS 'Each customer''s shopping cart (or a guest''s), with branch, coupon, delivery address and status. At checkout it becomes a sales order.';
COMMENT ON TABLE cart_item IS 'Items in the cart with quantity and price at the time they were added; can be saved for later.';
COMMENT ON TABLE online_payment_transaction IS 'Payment gateway attempts for online orders (success, failure, refund), linked to the receipt voucher.';
COMMENT ON TABLE online_order_status_history IS 'Order tracking timeline shown to the customer: placed, paid, packed, out for delivery, delivered.';
