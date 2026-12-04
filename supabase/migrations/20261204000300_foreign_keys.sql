-- Foreign keys for all tables (added after the tables so the order of creation does not matter).

ALTER TABLE financial_year ADD CONSTRAINT fk_financial_year_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE branch ADD CONSTRAINT fk_branch_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE document_series ADD CONSTRAINT fk_document_series_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE document_series ADD CONSTRAINT fk_document_series_fy_id FOREIGN KEY (fy_id) REFERENCES financial_year(fy_id);
ALTER TABLE account_group ADD CONSTRAINT fk_account_group_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE account_group ADD CONSTRAINT fk_account_group_parent_group_id FOREIGN KEY (parent_group_id) REFERENCES account_group(group_id);
ALTER TABLE ledger ADD CONSTRAINT fk_ledger_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE ledger ADD CONSTRAINT fk_ledger_group_id FOREIGN KEY (group_id) REFERENCES account_group(group_id);
ALTER TABLE ledger ADD CONSTRAINT fk_ledger_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE cost_category ADD CONSTRAINT fk_cost_category_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE cost_center ADD CONSTRAINT fk_cost_center_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE cost_center ADD CONSTRAINT fk_cost_center_cost_category_id FOREIGN KEY (cost_category_id) REFERENCES cost_category(cost_category_id);
ALTER TABLE cost_center ADD CONSTRAINT fk_cost_center_parent_cost_center_id FOREIGN KEY (parent_cost_center_id) REFERENCES cost_center(cost_center_id);
ALTER TABLE cost_center ADD CONSTRAINT fk_cost_center_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE branch_floor ADD CONSTRAINT fk_branch_floor_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE billing_counter ADD CONSTRAINT fk_billing_counter_floor_id FOREIGN KEY (floor_id) REFERENCES branch_floor(floor_id);
ALTER TABLE department_category ADD CONSTRAINT fk_department_category_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE department ADD CONSTRAINT fk_department_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE department ADD CONSTRAINT fk_department_department_category_id FOREIGN KEY (department_category_id) REFERENCES department_category(department_category_id);
ALTER TABLE department ADD CONSTRAINT fk_department_parent_department_id FOREIGN KEY (parent_department_id) REFERENCES department(department_id);
ALTER TABLE department ADD CONSTRAINT fk_department_cost_center_id FOREIGN KEY (cost_center_id) REFERENCES cost_center(cost_center_id);
ALTER TABLE employee_category ADD CONSTRAINT fk_employee_category_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE designation ADD CONSTRAINT fk_designation_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE employee ADD CONSTRAINT fk_employee_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE employee ADD CONSTRAINT fk_employee_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE employee ADD CONSTRAINT fk_employee_floor_id FOREIGN KEY (floor_id) REFERENCES branch_floor(floor_id);
ALTER TABLE employee ADD CONSTRAINT fk_employee_department_id FOREIGN KEY (department_id) REFERENCES department(department_id);
ALTER TABLE employee ADD CONSTRAINT fk_employee_designation_id FOREIGN KEY (designation_id) REFERENCES designation(designation_id);
ALTER TABLE employee ADD CONSTRAINT fk_employee_employee_category_id FOREIGN KEY (employee_category_id) REFERENCES employee_category(employee_category_id);
ALTER TABLE employee ADD CONSTRAINT fk_employee_reporting_to_id FOREIGN KEY (reporting_to_id) REFERENCES employee(employee_id);
ALTER TABLE employee ADD CONSTRAINT fk_employee_cost_center_id FOREIGN KEY (cost_center_id) REFERENCES cost_center(cost_center_id);
ALTER TABLE branch_department ADD CONSTRAINT fk_branch_department_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE branch_department ADD CONSTRAINT fk_branch_department_department_id FOREIGN KEY (department_id) REFERENCES department(department_id);
ALTER TABLE branch_department ADD CONSTRAINT fk_branch_department_head_employee_id FOREIGN KEY (head_employee_id) REFERENCES employee(employee_id);
ALTER TABLE employee_branch_history ADD CONSTRAINT fk_employee_branch_history_employee_id FOREIGN KEY (employee_id) REFERENCES employee(employee_id);
ALTER TABLE employee_branch_history ADD CONSTRAINT fk_employee_branch_history_from_branch_id FOREIGN KEY (from_branch_id) REFERENCES branch(branch_id);
ALTER TABLE employee_branch_history ADD CONSTRAINT fk_employee_branch_history_to_branch_id FOREIGN KEY (to_branch_id) REFERENCES branch(branch_id);
ALTER TABLE employee_branch_history ADD CONSTRAINT fk_employee_branch_history_to_floor_id FOREIGN KEY (to_floor_id) REFERENCES branch_floor(floor_id);
ALTER TABLE employee_branch_history ADD CONSTRAINT fk_employee_branch_history_approved_by_id FOREIGN KEY (approved_by_id) REFERENCES employee(employee_id);
ALTER TABLE warehouse ADD CONSTRAINT fk_warehouse_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE warehouse ADD CONSTRAINT fk_warehouse_incharge_employee_id FOREIGN KEY (incharge_employee_id) REFERENCES employee(employee_id);
ALTER TABLE app_user ADD CONSTRAINT fk_app_user_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE app_user ADD CONSTRAINT fk_app_user_employee_id FOREIGN KEY (employee_id) REFERENCES employee(employee_id);
ALTER TABLE app_user ADD CONSTRAINT fk_app_user_default_branch_id FOREIGN KEY (default_branch_id) REFERENCES branch(branch_id);
ALTER TABLE role ADD CONSTRAINT fk_role_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE role_permission ADD CONSTRAINT fk_role_permission_role_id FOREIGN KEY (role_id) REFERENCES role(role_id) ON DELETE CASCADE;
ALTER TABLE role_permission ADD CONSTRAINT fk_role_permission_permission_id FOREIGN KEY (permission_id) REFERENCES permission(permission_id);
ALTER TABLE user_role ADD CONSTRAINT fk_user_role_user_id FOREIGN KEY (user_id) REFERENCES app_user(user_id) ON DELETE CASCADE;
ALTER TABLE user_role ADD CONSTRAINT fk_user_role_role_id FOREIGN KEY (role_id) REFERENCES role(role_id);
ALTER TABLE user_role ADD CONSTRAINT fk_user_role_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE user_role ADD CONSTRAINT fk_user_role_assigned_by_id FOREIGN KEY (assigned_by_id) REFERENCES app_user(user_id);
ALTER TABLE user_branch_access ADD CONSTRAINT fk_user_branch_access_user_id FOREIGN KEY (user_id) REFERENCES app_user(user_id) ON DELETE CASCADE;
ALTER TABLE user_branch_access ADD CONSTRAINT fk_user_branch_access_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE user_login_log ADD CONSTRAINT fk_user_login_log_user_id FOREIGN KEY (user_id) REFERENCES app_user(user_id);
ALTER TABLE user_login_log ADD CONSTRAINT fk_user_login_log_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE pos_session ADD CONSTRAINT fk_pos_session_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE pos_session ADD CONSTRAINT fk_pos_session_counter_id FOREIGN KEY (counter_id) REFERENCES billing_counter(counter_id);
ALTER TABLE pos_session ADD CONSTRAINT fk_pos_session_cash_ledger_id FOREIGN KEY (cash_ledger_id) REFERENCES ledger(ledger_id);
ALTER TABLE pos_session ADD CONSTRAINT fk_pos_session_opened_by_id FOREIGN KEY (opened_by_id) REFERENCES app_user(user_id);
ALTER TABLE pos_session ADD CONSTRAINT fk_pos_session_closed_by_id FOREIGN KEY (closed_by_id) REFERENCES app_user(user_id);
ALTER TABLE pos_session ADD CONSTRAINT fk_pos_session_verified_by_id FOREIGN KEY (verified_by_id) REFERENCES app_user(user_id);
ALTER TABLE pos_cash_denomination ADD CONSTRAINT fk_pos_cash_denomination_pos_session_id FOREIGN KEY (pos_session_id) REFERENCES pos_session(pos_session_id) ON DELETE CASCADE;
ALTER TABLE party ADD CONSTRAINT fk_party_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE party ADD CONSTRAINT fk_party_ledger_id FOREIGN KEY (ledger_id) REFERENCES ledger(ledger_id);
ALTER TABLE party ADD CONSTRAINT fk_party_home_branch_id FOREIGN KEY (home_branch_id) REFERENCES branch(branch_id);
ALTER TABLE party_address ADD CONSTRAINT fk_party_address_party_id FOREIGN KEY (party_id) REFERENCES party(party_id) ON DELETE CASCADE;
ALTER TABLE unit ADD CONSTRAINT fk_unit_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE tax_rate ADD CONSTRAINT fk_tax_rate_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE product_category ADD CONSTRAINT fk_product_category_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE product_category ADD CONSTRAINT fk_product_category_parent_category_id FOREIGN KEY (parent_category_id) REFERENCES product_category(product_category_id);
ALTER TABLE item ADD CONSTRAINT fk_item_product_category_id FOREIGN KEY (product_category_id) REFERENCES product_category(product_category_id);
ALTER TABLE item ADD CONSTRAINT fk_item_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE item ADD CONSTRAINT fk_item_unit_id FOREIGN KEY (unit_id) REFERENCES unit(unit_id);
ALTER TABLE item ADD CONSTRAINT fk_item_tax_rate_id FOREIGN KEY (tax_rate_id) REFERENCES tax_rate(tax_rate_id);

-- Foreign keys for tables from business_schema.pdf, pages 40-75 (sections 10-23).
-- Run after all tables exist.

-- sales_order
ALTER TABLE sales_order ADD CONSTRAINT fk_sales_order_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE sales_order ADD CONSTRAINT fk_sales_order_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE sales_order ADD CONSTRAINT fk_sales_order_fy_id FOREIGN KEY (fy_id) REFERENCES financial_year(fy_id);
ALTER TABLE sales_order ADD CONSTRAINT fk_sales_order_customer_id FOREIGN KEY (customer_id) REFERENCES party(party_id);
ALTER TABLE sales_order ADD CONSTRAINT fk_sales_order_supplier_party_id FOREIGN KEY (supplier_party_id) REFERENCES party(party_id);
ALTER TABLE sales_order ADD CONSTRAINT fk_sales_order_shipping_address_id FOREIGN KEY (shipping_address_id) REFERENCES party_address(address_id);

-- sales_order_item
ALTER TABLE sales_order_item ADD CONSTRAINT fk_sales_order_item_sales_order_id FOREIGN KEY (sales_order_id) REFERENCES sales_order(sales_order_id) ON DELETE CASCADE;
ALTER TABLE sales_order_item ADD CONSTRAINT fk_sales_order_item_item_id FOREIGN KEY (item_id) REFERENCES item(item_id);
ALTER TABLE sales_order_item ADD CONSTRAINT fk_sales_order_item_unit_id FOREIGN KEY (unit_id) REFERENCES unit(unit_id);

-- purchase_order
ALTER TABLE purchase_order ADD CONSTRAINT fk_purchase_order_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE purchase_order ADD CONSTRAINT fk_purchase_order_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE purchase_order ADD CONSTRAINT fk_purchase_order_fy_id FOREIGN KEY (fy_id) REFERENCES financial_year(fy_id);
ALTER TABLE purchase_order ADD CONSTRAINT fk_purchase_order_supplier_id FOREIGN KEY (supplier_id) REFERENCES party(party_id);
ALTER TABLE purchase_order ADD CONSTRAINT fk_purchase_order_delivery_branch_id FOREIGN KEY (delivery_branch_id) REFERENCES branch(branch_id);
ALTER TABLE purchase_order ADD CONSTRAINT fk_purchase_order_ship_to_party_id FOREIGN KEY (ship_to_party_id) REFERENCES party(party_id);
ALTER TABLE purchase_order ADD CONSTRAINT fk_purchase_order_ship_to_address_id FOREIGN KEY (ship_to_address_id) REFERENCES party_address(address_id);
ALTER TABLE purchase_order ADD CONSTRAINT fk_purchase_order_linked_sales_order_id FOREIGN KEY (linked_sales_order_id) REFERENCES sales_order(sales_order_id);

-- purchase_order_item
ALTER TABLE purchase_order_item ADD CONSTRAINT fk_purchase_order_item_purchase_order_id FOREIGN KEY (purchase_order_id) REFERENCES purchase_order(purchase_order_id) ON DELETE CASCADE;
ALTER TABLE purchase_order_item ADD CONSTRAINT fk_purchase_order_item_item_id FOREIGN KEY (item_id) REFERENCES item(item_id);
ALTER TABLE purchase_order_item ADD CONSTRAINT fk_purchase_order_item_unit_id FOREIGN KEY (unit_id) REFERENCES unit(unit_id);

-- purchase_invoice
ALTER TABLE purchase_invoice ADD CONSTRAINT fk_purchase_invoice_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE purchase_invoice ADD CONSTRAINT fk_purchase_invoice_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE purchase_invoice ADD CONSTRAINT fk_purchase_invoice_fy_id FOREIGN KEY (fy_id) REFERENCES financial_year(fy_id);
ALTER TABLE purchase_invoice ADD CONSTRAINT fk_purchase_invoice_supplier_id FOREIGN KEY (supplier_id) REFERENCES party(party_id);
ALTER TABLE purchase_invoice ADD CONSTRAINT fk_purchase_invoice_purchase_order_id FOREIGN KEY (purchase_order_id) REFERENCES purchase_order(purchase_order_id);
ALTER TABLE purchase_invoice ADD CONSTRAINT fk_purchase_invoice_warehouse_id FOREIGN KEY (warehouse_id) REFERENCES warehouse(warehouse_id);
ALTER TABLE purchase_invoice ADD CONSTRAINT fk_purchase_invoice_ship_to_party_id FOREIGN KEY (ship_to_party_id) REFERENCES party(party_id);
ALTER TABLE purchase_invoice ADD CONSTRAINT fk_purchase_invoice_ship_to_address_id FOREIGN KEY (ship_to_address_id) REFERENCES party_address(address_id);
ALTER TABLE purchase_invoice ADD CONSTRAINT fk_purchase_invoice_linked_sales_order_id FOREIGN KEY (linked_sales_order_id) REFERENCES sales_order(sales_order_id);
ALTER TABLE purchase_invoice ADD CONSTRAINT fk_purchase_invoice_entered_by_employee_id FOREIGN KEY (entered_by_employee_id) REFERENCES employee(employee_id);
ALTER TABLE purchase_invoice ADD CONSTRAINT fk_purchase_invoice_floor_id FOREIGN KEY (floor_id) REFERENCES branch_floor(floor_id);

-- purchase_invoice_item
ALTER TABLE purchase_invoice_item ADD CONSTRAINT fk_purchase_invoice_item_purchase_invoice_id FOREIGN KEY (purchase_invoice_id) REFERENCES purchase_invoice(purchase_invoice_id) ON DELETE CASCADE;
ALTER TABLE purchase_invoice_item ADD CONSTRAINT fk_purchase_invoice_item_po_item_id FOREIGN KEY (po_item_id) REFERENCES purchase_order_item(po_item_id);
ALTER TABLE purchase_invoice_item ADD CONSTRAINT fk_purchase_invoice_item_item_id FOREIGN KEY (item_id) REFERENCES item(item_id);
ALTER TABLE purchase_invoice_item ADD CONSTRAINT fk_purchase_invoice_item_unit_id FOREIGN KEY (unit_id) REFERENCES unit(unit_id);

-- sales_invoice
ALTER TABLE sales_invoice ADD CONSTRAINT fk_sales_invoice_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE sales_invoice ADD CONSTRAINT fk_sales_invoice_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE sales_invoice ADD CONSTRAINT fk_sales_invoice_fy_id FOREIGN KEY (fy_id) REFERENCES financial_year(fy_id);
ALTER TABLE sales_invoice ADD CONSTRAINT fk_sales_invoice_customer_id FOREIGN KEY (customer_id) REFERENCES party(party_id);
ALTER TABLE sales_invoice ADD CONSTRAINT fk_sales_invoice_sales_order_id FOREIGN KEY (sales_order_id) REFERENCES sales_order(sales_order_id);
ALTER TABLE sales_invoice ADD CONSTRAINT fk_sales_invoice_billing_address_id FOREIGN KEY (billing_address_id) REFERENCES party_address(address_id);
ALTER TABLE sales_invoice ADD CONSTRAINT fk_sales_invoice_shipping_address_id FOREIGN KEY (shipping_address_id) REFERENCES party_address(address_id);
ALTER TABLE sales_invoice ADD CONSTRAINT fk_sales_invoice_warehouse_id FOREIGN KEY (warehouse_id) REFERENCES warehouse(warehouse_id);
ALTER TABLE sales_invoice ADD CONSTRAINT fk_sales_invoice_linked_purchase_invoice_id FOREIGN KEY (linked_purchase_invoice_id) REFERENCES purchase_invoice(purchase_invoice_id);
ALTER TABLE sales_invoice ADD CONSTRAINT fk_sales_invoice_dispatch_from_party_id FOREIGN KEY (dispatch_from_party_id) REFERENCES party(party_id);
ALTER TABLE sales_invoice ADD CONSTRAINT fk_sales_invoice_dispatch_from_address_id FOREIGN KEY (dispatch_from_address_id) REFERENCES party_address(address_id);
ALTER TABLE sales_invoice ADD CONSTRAINT fk_sales_invoice_billed_by_employee_id FOREIGN KEY (billed_by_employee_id) REFERENCES employee(employee_id);
ALTER TABLE sales_invoice ADD CONSTRAINT fk_sales_invoice_salesperson_employee_id FOREIGN KEY (salesperson_employee_id) REFERENCES employee(employee_id);
ALTER TABLE sales_invoice ADD CONSTRAINT fk_sales_invoice_floor_id FOREIGN KEY (floor_id) REFERENCES branch_floor(floor_id);
ALTER TABLE sales_invoice ADD CONSTRAINT fk_sales_invoice_counter_id FOREIGN KEY (counter_id) REFERENCES billing_counter(counter_id);
ALTER TABLE sales_invoice ADD CONSTRAINT fk_sales_invoice_pos_session_id FOREIGN KEY (pos_session_id) REFERENCES pos_session(pos_session_id);
ALTER TABLE sales_invoice ADD CONSTRAINT fk_sales_invoice_cost_center_id FOREIGN KEY (cost_center_id) REFERENCES cost_center(cost_center_id);

-- sales_invoice_item
ALTER TABLE sales_invoice_item ADD CONSTRAINT fk_sales_invoice_item_sales_invoice_id FOREIGN KEY (sales_invoice_id) REFERENCES sales_invoice(sales_invoice_id) ON DELETE CASCADE;
ALTER TABLE sales_invoice_item ADD CONSTRAINT fk_sales_invoice_item_so_item_id FOREIGN KEY (so_item_id) REFERENCES sales_order_item(so_item_id);
ALTER TABLE sales_invoice_item ADD CONSTRAINT fk_sales_invoice_item_item_id FOREIGN KEY (item_id) REFERENCES item(item_id);
ALTER TABLE sales_invoice_item ADD CONSTRAINT fk_sales_invoice_item_unit_id FOREIGN KEY (unit_id) REFERENCES unit(unit_id);

-- purchase_return
ALTER TABLE purchase_return ADD CONSTRAINT fk_purchase_return_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE purchase_return ADD CONSTRAINT fk_purchase_return_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE purchase_return ADD CONSTRAINT fk_purchase_return_fy_id FOREIGN KEY (fy_id) REFERENCES financial_year(fy_id);
ALTER TABLE purchase_return ADD CONSTRAINT fk_purchase_return_supplier_id FOREIGN KEY (supplier_id) REFERENCES party(party_id);
ALTER TABLE purchase_return ADD CONSTRAINT fk_purchase_return_purchase_invoice_id FOREIGN KEY (purchase_invoice_id) REFERENCES purchase_invoice(purchase_invoice_id);

-- purchase_return_item
ALTER TABLE purchase_return_item ADD CONSTRAINT fk_purchase_return_item_purchase_return_id FOREIGN KEY (purchase_return_id) REFERENCES purchase_return(purchase_return_id) ON DELETE CASCADE;
ALTER TABLE purchase_return_item ADD CONSTRAINT fk_purchase_return_item_pi_item_id FOREIGN KEY (pi_item_id) REFERENCES purchase_invoice_item(pi_item_id);
ALTER TABLE purchase_return_item ADD CONSTRAINT fk_purchase_return_item_item_id FOREIGN KEY (item_id) REFERENCES item(item_id);

-- sales_return
ALTER TABLE sales_return ADD CONSTRAINT fk_sales_return_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE sales_return ADD CONSTRAINT fk_sales_return_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE sales_return ADD CONSTRAINT fk_sales_return_fy_id FOREIGN KEY (fy_id) REFERENCES financial_year(fy_id);
ALTER TABLE sales_return ADD CONSTRAINT fk_sales_return_customer_id FOREIGN KEY (customer_id) REFERENCES party(party_id);
ALTER TABLE sales_return ADD CONSTRAINT fk_sales_return_sales_invoice_id FOREIGN KEY (sales_invoice_id) REFERENCES sales_invoice(sales_invoice_id);

-- sales_return_item
ALTER TABLE sales_return_item ADD CONSTRAINT fk_sales_return_item_sales_return_id FOREIGN KEY (sales_return_id) REFERENCES sales_return(sales_return_id) ON DELETE CASCADE;
ALTER TABLE sales_return_item ADD CONSTRAINT fk_sales_return_item_si_item_id FOREIGN KEY (si_item_id) REFERENCES sales_invoice_item(si_item_id);
ALTER TABLE sales_return_item ADD CONSTRAINT fk_sales_return_item_item_id FOREIGN KEY (item_id) REFERENCES item(item_id);

-- payment
ALTER TABLE payment ADD CONSTRAINT fk_payment_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE payment ADD CONSTRAINT fk_payment_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE payment ADD CONSTRAINT fk_payment_fy_id FOREIGN KEY (fy_id) REFERENCES financial_year(fy_id);
ALTER TABLE payment ADD CONSTRAINT fk_payment_party_id FOREIGN KEY (party_id) REFERENCES party(party_id);
ALTER TABLE payment ADD CONSTRAINT fk_payment_from_ledger_id FOREIGN KEY (from_ledger_id) REFERENCES ledger(ledger_id);
ALTER TABLE payment ADD CONSTRAINT fk_payment_to_ledger_id FOREIGN KEY (to_ledger_id) REFERENCES ledger(ledger_id);

-- payment_allocation
ALTER TABLE payment_allocation ADD CONSTRAINT fk_payment_allocation_payment_id FOREIGN KEY (payment_id) REFERENCES payment(payment_id) ON DELETE CASCADE;
ALTER TABLE payment_allocation ADD CONSTRAINT fk_payment_allocation_sales_invoice_id FOREIGN KEY (sales_invoice_id) REFERENCES sales_invoice(sales_invoice_id);
ALTER TABLE payment_allocation ADD CONSTRAINT fk_payment_allocation_purchase_invoice_id FOREIGN KEY (purchase_invoice_id) REFERENCES purchase_invoice(purchase_invoice_id);
ALTER TABLE payment_allocation ADD CONSTRAINT fk_payment_allocation_sales_return_id FOREIGN KEY (sales_return_id) REFERENCES sales_return(sales_return_id);
ALTER TABLE payment_allocation ADD CONSTRAINT fk_payment_allocation_purchase_return_id FOREIGN KEY (purchase_return_id) REFERENCES purchase_return(purchase_return_id);

-- invoice_payment_split
ALTER TABLE invoice_payment_split ADD CONSTRAINT fk_invoice_payment_split_sales_invoice_id FOREIGN KEY (sales_invoice_id) REFERENCES sales_invoice(sales_invoice_id) ON DELETE CASCADE;
ALTER TABLE invoice_payment_split ADD CONSTRAINT fk_invoice_payment_split_ledger_id FOREIGN KEY (ledger_id) REFERENCES ledger(ledger_id);
ALTER TABLE invoice_payment_split ADD CONSTRAINT fk_invoice_payment_split_pos_session_id FOREIGN KEY (pos_session_id) REFERENCES pos_session(pos_session_id);
ALTER TABLE invoice_payment_split ADD CONSTRAINT fk_invoice_payment_split_payment_id FOREIGN KEY (payment_id) REFERENCES payment(payment_id);

-- expense_voucher
ALTER TABLE expense_voucher ADD CONSTRAINT fk_expense_voucher_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE expense_voucher ADD CONSTRAINT fk_expense_voucher_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE expense_voucher ADD CONSTRAINT fk_expense_voucher_fy_id FOREIGN KEY (fy_id) REFERENCES financial_year(fy_id);
ALTER TABLE expense_voucher ADD CONSTRAINT fk_expense_voucher_paid_from_ledger_id FOREIGN KEY (paid_from_ledger_id) REFERENCES ledger(ledger_id);

-- expense_voucher_line
ALTER TABLE expense_voucher_line ADD CONSTRAINT fk_expense_voucher_line_expense_voucher_id FOREIGN KEY (expense_voucher_id) REFERENCES expense_voucher(expense_voucher_id) ON DELETE CASCADE;
ALTER TABLE expense_voucher_line ADD CONSTRAINT fk_expense_voucher_line_expense_ledger_id FOREIGN KEY (expense_ledger_id) REFERENCES ledger(ledger_id);
ALTER TABLE expense_voucher_line ADD CONSTRAINT fk_expense_voucher_line_cost_center_id FOREIGN KEY (cost_center_id) REFERENCES cost_center(cost_center_id);

-- cash_day_close
ALTER TABLE cash_day_close ADD CONSTRAINT fk_cash_day_close_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE cash_day_close ADD CONSTRAINT fk_cash_day_close_cash_ledger_id FOREIGN KEY (cash_ledger_id) REFERENCES ledger(ledger_id);

-- journal_voucher
ALTER TABLE journal_voucher ADD CONSTRAINT fk_journal_voucher_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE journal_voucher ADD CONSTRAINT fk_journal_voucher_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE journal_voucher ADD CONSTRAINT fk_journal_voucher_fy_id FOREIGN KEY (fy_id) REFERENCES financial_year(fy_id);
ALTER TABLE journal_voucher ADD CONSTRAINT fk_journal_voucher_from_branch_id FOREIGN KEY (from_branch_id) REFERENCES branch(branch_id);
ALTER TABLE journal_voucher ADD CONSTRAINT fk_journal_voucher_to_branch_id FOREIGN KEY (to_branch_id) REFERENCES branch(branch_id);

-- journal_line
ALTER TABLE journal_line ADD CONSTRAINT fk_journal_line_journal_id FOREIGN KEY (journal_id) REFERENCES journal_voucher(journal_id) ON DELETE CASCADE;
ALTER TABLE journal_line ADD CONSTRAINT fk_journal_line_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE journal_line ADD CONSTRAINT fk_journal_line_ledger_id FOREIGN KEY (ledger_id) REFERENCES ledger(ledger_id);
ALTER TABLE journal_line ADD CONSTRAINT fk_journal_line_party_id FOREIGN KEY (party_id) REFERENCES party(party_id);
ALTER TABLE journal_line ADD CONSTRAINT fk_journal_line_cost_center_id FOREIGN KEY (cost_center_id) REFERENCES cost_center(cost_center_id);

-- ledger_entry
ALTER TABLE ledger_entry ADD CONSTRAINT fk_ledger_entry_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE ledger_entry ADD CONSTRAINT fk_ledger_entry_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE ledger_entry ADD CONSTRAINT fk_ledger_entry_fy_id FOREIGN KEY (fy_id) REFERENCES financial_year(fy_id);
ALTER TABLE ledger_entry ADD CONSTRAINT fk_ledger_entry_ledger_id FOREIGN KEY (ledger_id) REFERENCES ledger(ledger_id);
ALTER TABLE ledger_entry ADD CONSTRAINT fk_ledger_entry_party_id FOREIGN KEY (party_id) REFERENCES party(party_id);

-- cost_allocation
ALTER TABLE cost_allocation ADD CONSTRAINT fk_cost_allocation_entry_id FOREIGN KEY (entry_id) REFERENCES ledger_entry(entry_id) ON DELETE CASCADE;
ALTER TABLE cost_allocation ADD CONSTRAINT fk_cost_allocation_cost_center_id FOREIGN KEY (cost_center_id) REFERENCES cost_center(cost_center_id);

-- bank_statement
ALTER TABLE bank_statement ADD CONSTRAINT fk_bank_statement_bank_ledger_id FOREIGN KEY (bank_ledger_id) REFERENCES ledger(ledger_id);
ALTER TABLE bank_statement ADD CONSTRAINT fk_bank_statement_imported_by_id FOREIGN KEY (imported_by_id) REFERENCES app_user(user_id);

-- bank_statement_line
ALTER TABLE bank_statement_line ADD CONSTRAINT fk_bank_statement_line_statement_id FOREIGN KEY (statement_id) REFERENCES bank_statement(statement_id) ON DELETE CASCADE;
ALTER TABLE bank_statement_line ADD CONSTRAINT fk_bank_statement_line_matched_entry_id FOREIGN KEY (matched_entry_id) REFERENCES ledger_entry(entry_id);
ALTER TABLE bank_statement_line ADD CONSTRAINT fk_bank_statement_line_matched_by_id FOREIGN KEY (matched_by_id) REFERENCES app_user(user_id);

-- bank_reconciliation
ALTER TABLE bank_reconciliation ADD CONSTRAINT fk_bank_reconciliation_bank_ledger_id FOREIGN KEY (bank_ledger_id) REFERENCES ledger(ledger_id);
ALTER TABLE bank_reconciliation ADD CONSTRAINT fk_bank_reconciliation_statement_id FOREIGN KEY (statement_id) REFERENCES bank_statement(statement_id);
ALTER TABLE bank_reconciliation ADD CONSTRAINT fk_bank_reconciliation_reconciled_by_id FOREIGN KEY (reconciled_by_id) REFERENCES app_user(user_id);

-- cheque_register
ALTER TABLE cheque_register ADD CONSTRAINT fk_cheque_register_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE cheque_register ADD CONSTRAINT fk_cheque_register_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE cheque_register ADD CONSTRAINT fk_cheque_register_bank_ledger_id FOREIGN KEY (bank_ledger_id) REFERENCES ledger(ledger_id);
ALTER TABLE cheque_register ADD CONSTRAINT fk_cheque_register_party_id FOREIGN KEY (party_id) REFERENCES party(party_id);
ALTER TABLE cheque_register ADD CONSTRAINT fk_cheque_register_payment_id FOREIGN KEY (payment_id) REFERENCES payment(payment_id);
ALTER TABLE cheque_register ADD CONSTRAINT fk_cheque_register_replaced_by_cheque_id FOREIGN KEY (replaced_by_cheque_id) REFERENCES cheque_register(cheque_id);

-- document_activity_log
ALTER TABLE document_activity_log ADD CONSTRAINT fk_document_activity_log_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE document_activity_log ADD CONSTRAINT fk_document_activity_log_employee_id FOREIGN KEY (employee_id) REFERENCES employee(employee_id);
ALTER TABLE document_activity_log ADD CONSTRAINT fk_document_activity_log_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE document_activity_log ADD CONSTRAINT fk_document_activity_log_floor_id FOREIGN KEY (floor_id) REFERENCES branch_floor(floor_id);
ALTER TABLE document_activity_log ADD CONSTRAINT fk_document_activity_log_counter_id FOREIGN KEY (counter_id) REFERENCES billing_counter(counter_id);

-- Foreign keys for tables from business_schema.pdf pages 76-100 (sections 24-28).
ALTER TABLE stock_ledger ADD CONSTRAINT fk_stock_ledger_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE stock_ledger ADD CONSTRAINT fk_stock_ledger_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE stock_ledger ADD CONSTRAINT fk_stock_ledger_warehouse_id FOREIGN KEY (warehouse_id) REFERENCES warehouse(warehouse_id);
ALTER TABLE stock_ledger ADD CONSTRAINT fk_stock_ledger_item_id FOREIGN KEY (item_id) REFERENCES item(item_id);
ALTER TABLE stock_transfer ADD CONSTRAINT fk_stock_transfer_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE stock_transfer ADD CONSTRAINT fk_stock_transfer_fy_id FOREIGN KEY (fy_id) REFERENCES financial_year(fy_id);
ALTER TABLE stock_transfer ADD CONSTRAINT fk_stock_transfer_from_branch_id FOREIGN KEY (from_branch_id) REFERENCES branch(branch_id);
ALTER TABLE stock_transfer ADD CONSTRAINT fk_stock_transfer_from_warehouse_id FOREIGN KEY (from_warehouse_id) REFERENCES warehouse(warehouse_id);
ALTER TABLE stock_transfer ADD CONSTRAINT fk_stock_transfer_to_branch_id FOREIGN KEY (to_branch_id) REFERENCES branch(branch_id);
ALTER TABLE stock_transfer ADD CONSTRAINT fk_stock_transfer_to_warehouse_id FOREIGN KEY (to_warehouse_id) REFERENCES warehouse(warehouse_id);
ALTER TABLE stock_transfer ADD CONSTRAINT fk_stock_transfer_sent_by_id FOREIGN KEY (sent_by_id) REFERENCES employee(employee_id);
ALTER TABLE stock_transfer ADD CONSTRAINT fk_stock_transfer_received_by_id FOREIGN KEY (received_by_id) REFERENCES employee(employee_id);
ALTER TABLE stock_transfer_item ADD CONSTRAINT fk_stock_transfer_item_stock_transfer_id FOREIGN KEY (stock_transfer_id) REFERENCES stock_transfer(stock_transfer_id) ON DELETE CASCADE;
ALTER TABLE stock_transfer_item ADD CONSTRAINT fk_stock_transfer_item_item_id FOREIGN KEY (item_id) REFERENCES item(item_id);
ALTER TABLE stock_count ADD CONSTRAINT fk_stock_count_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE stock_count ADD CONSTRAINT fk_stock_count_warehouse_id FOREIGN KEY (warehouse_id) REFERENCES warehouse(warehouse_id);
ALTER TABLE stock_count ADD CONSTRAINT fk_stock_count_counted_by_id FOREIGN KEY (counted_by_id) REFERENCES employee(employee_id);
ALTER TABLE stock_count ADD CONSTRAINT fk_stock_count_approved_by_id FOREIGN KEY (approved_by_id) REFERENCES app_user(user_id);
ALTER TABLE stock_count_item ADD CONSTRAINT fk_stock_count_item_stock_count_id FOREIGN KEY (stock_count_id) REFERENCES stock_count(stock_count_id) ON DELETE CASCADE;
ALTER TABLE stock_count_item ADD CONSTRAINT fk_stock_count_item_item_id FOREIGN KEY (item_id) REFERENCES item(item_id);
ALTER TABLE stock_adjustment ADD CONSTRAINT fk_stock_adjustment_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE stock_adjustment ADD CONSTRAINT fk_stock_adjustment_warehouse_id FOREIGN KEY (warehouse_id) REFERENCES warehouse(warehouse_id);
ALTER TABLE stock_adjustment ADD CONSTRAINT fk_stock_adjustment_stock_count_id FOREIGN KEY (stock_count_id) REFERENCES stock_count(stock_count_id);
ALTER TABLE stock_adjustment ADD CONSTRAINT fk_stock_adjustment_created_by_id FOREIGN KEY (created_by_id) REFERENCES app_user(user_id);
ALTER TABLE stock_adjustment ADD CONSTRAINT fk_stock_adjustment_approved_by_id FOREIGN KEY (approved_by_id) REFERENCES app_user(user_id);
ALTER TABLE stock_adjustment ADD CONSTRAINT fk_stock_adjustment_journal_id FOREIGN KEY (journal_id) REFERENCES journal_voucher(journal_id);
ALTER TABLE stock_adjustment_item ADD CONSTRAINT fk_stock_adjustment_item_stock_adjustment_id FOREIGN KEY (stock_adjustment_id) REFERENCES stock_adjustment(stock_adjustment_id) ON DELETE CASCADE;
ALTER TABLE stock_adjustment_item ADD CONSTRAINT fk_stock_adjustment_item_item_id FOREIGN KEY (item_id) REFERENCES item(item_id);
ALTER TABLE transporter ADD CONSTRAINT fk_transporter_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE transporter ADD CONSTRAINT fk_transporter_party_id FOREIGN KEY (party_id) REFERENCES party(party_id);
ALTER TABLE vehicle ADD CONSTRAINT fk_vehicle_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE vehicle ADD CONSTRAINT fk_vehicle_transporter_id FOREIGN KEY (transporter_id) REFERENCES transporter(transporter_id);
ALTER TABLE vehicle ADD CONSTRAINT fk_vehicle_home_branch_id FOREIGN KEY (home_branch_id) REFERENCES branch(branch_id);
ALTER TABLE vehicle ADD CONSTRAINT fk_vehicle_cost_center_id FOREIGN KEY (cost_center_id) REFERENCES cost_center(cost_center_id);
ALTER TABLE vehicle_document ADD CONSTRAINT fk_vehicle_document_vehicle_id FOREIGN KEY (vehicle_id) REFERENCES vehicle(vehicle_id) ON DELETE CASCADE;
ALTER TABLE driver ADD CONSTRAINT fk_driver_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE driver ADD CONSTRAINT fk_driver_employee_id FOREIGN KEY (employee_id) REFERENCES employee(employee_id);
ALTER TABLE driver ADD CONSTRAINT fk_driver_transporter_id FOREIGN KEY (transporter_id) REFERENCES transporter(transporter_id);
ALTER TABLE shipment ADD CONSTRAINT fk_shipment_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE shipment ADD CONSTRAINT fk_shipment_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE shipment ADD CONSTRAINT fk_shipment_fy_id FOREIGN KEY (fy_id) REFERENCES financial_year(fy_id);
ALTER TABLE shipment ADD CONSTRAINT fk_shipment_from_warehouse_id FOREIGN KEY (from_warehouse_id) REFERENCES warehouse(warehouse_id);
ALTER TABLE shipment ADD CONSTRAINT fk_shipment_from_party_id FOREIGN KEY (from_party_id) REFERENCES party(party_id);
ALTER TABLE shipment ADD CONSTRAINT fk_shipment_from_address_id FOREIGN KEY (from_address_id) REFERENCES party_address(address_id);
ALTER TABLE shipment ADD CONSTRAINT fk_shipment_to_warehouse_id FOREIGN KEY (to_warehouse_id) REFERENCES warehouse(warehouse_id);
ALTER TABLE shipment ADD CONSTRAINT fk_shipment_to_party_id FOREIGN KEY (to_party_id) REFERENCES party(party_id);
ALTER TABLE shipment ADD CONSTRAINT fk_shipment_to_address_id FOREIGN KEY (to_address_id) REFERENCES party_address(address_id);
ALTER TABLE shipment ADD CONSTRAINT fk_shipment_vehicle_id FOREIGN KEY (vehicle_id) REFERENCES vehicle(vehicle_id);
ALTER TABLE shipment ADD CONSTRAINT fk_shipment_driver_id FOREIGN KEY (driver_id) REFERENCES driver(driver_id);
ALTER TABLE shipment ADD CONSTRAINT fk_shipment_transporter_id FOREIGN KEY (transporter_id) REFERENCES transporter(transporter_id);
ALTER TABLE shipment ADD CONSTRAINT fk_shipment_created_by_id FOREIGN KEY (created_by_id) REFERENCES employee(employee_id);
ALTER TABLE shipment_document ADD CONSTRAINT fk_shipment_document_shipment_id FOREIGN KEY (shipment_id) REFERENCES shipment(shipment_id) ON DELETE CASCADE;
ALTER TABLE shipment_document ADD CONSTRAINT fk_shipment_document_sales_invoice_id FOREIGN KEY (sales_invoice_id) REFERENCES sales_invoice(sales_invoice_id);
ALTER TABLE shipment_document ADD CONSTRAINT fk_shipment_document_sales_order_id FOREIGN KEY (sales_order_id) REFERENCES sales_order(sales_order_id);
ALTER TABLE shipment_document ADD CONSTRAINT fk_shipment_document_purchase_order_id FOREIGN KEY (purchase_order_id) REFERENCES purchase_order(purchase_order_id);
ALTER TABLE shipment_document ADD CONSTRAINT fk_shipment_document_stock_transfer_id FOREIGN KEY (stock_transfer_id) REFERENCES stock_transfer(stock_transfer_id);
ALTER TABLE shipment_document ADD CONSTRAINT fk_shipment_document_sales_return_id FOREIGN KEY (sales_return_id) REFERENCES sales_return(sales_return_id);
ALTER TABLE shipment_item ADD CONSTRAINT fk_shipment_item_shipment_id FOREIGN KEY (shipment_id) REFERENCES shipment(shipment_id) ON DELETE CASCADE;
ALTER TABLE shipment_item ADD CONSTRAINT fk_shipment_item_item_id FOREIGN KEY (item_id) REFERENCES item(item_id);
ALTER TABLE shipment_event ADD CONSTRAINT fk_shipment_event_shipment_id FOREIGN KEY (shipment_id) REFERENCES shipment(shipment_id) ON DELETE CASCADE;
ALTER TABLE shipment_event ADD CONSTRAINT fk_shipment_event_done_by_id FOREIGN KEY (done_by_id) REFERENCES employee(employee_id);
ALTER TABLE goods_receipt ADD CONSTRAINT fk_goods_receipt_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE goods_receipt ADD CONSTRAINT fk_goods_receipt_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE goods_receipt ADD CONSTRAINT fk_goods_receipt_fy_id FOREIGN KEY (fy_id) REFERENCES financial_year(fy_id);
ALTER TABLE goods_receipt ADD CONSTRAINT fk_goods_receipt_warehouse_id FOREIGN KEY (warehouse_id) REFERENCES warehouse(warehouse_id);
ALTER TABLE goods_receipt ADD CONSTRAINT fk_goods_receipt_supplier_id FOREIGN KEY (supplier_id) REFERENCES party(party_id);
ALTER TABLE goods_receipt ADD CONSTRAINT fk_goods_receipt_purchase_order_id FOREIGN KEY (purchase_order_id) REFERENCES purchase_order(purchase_order_id);
ALTER TABLE goods_receipt ADD CONSTRAINT fk_goods_receipt_purchase_invoice_id FOREIGN KEY (purchase_invoice_id) REFERENCES purchase_invoice(purchase_invoice_id);
ALTER TABLE goods_receipt ADD CONSTRAINT fk_goods_receipt_shipment_id FOREIGN KEY (shipment_id) REFERENCES shipment(shipment_id);
ALTER TABLE goods_receipt ADD CONSTRAINT fk_goods_receipt_received_by_id FOREIGN KEY (received_by_id) REFERENCES employee(employee_id);
ALTER TABLE goods_receipt_item ADD CONSTRAINT fk_goods_receipt_item_grn_id FOREIGN KEY (grn_id) REFERENCES goods_receipt(grn_id) ON DELETE CASCADE;
ALTER TABLE goods_receipt_item ADD CONSTRAINT fk_goods_receipt_item_po_item_id FOREIGN KEY (po_item_id) REFERENCES purchase_order_item(po_item_id);
ALTER TABLE goods_receipt_item ADD CONSTRAINT fk_goods_receipt_item_item_id FOREIGN KEY (item_id) REFERENCES item(item_id);
ALTER TABLE goods_receipt_item ADD CONSTRAINT fk_goods_receipt_item_qc_by_id FOREIGN KEY (qc_by_id) REFERENCES employee(employee_id);
ALTER TABLE landed_cost ADD CONSTRAINT fk_landed_cost_grn_id FOREIGN KEY (grn_id) REFERENCES goods_receipt(grn_id);
ALTER TABLE landed_cost ADD CONSTRAINT fk_landed_cost_vendor_party_id FOREIGN KEY (vendor_party_id) REFERENCES party(party_id);
ALTER TABLE landed_cost ADD CONSTRAINT fk_landed_cost_transporter_id FOREIGN KEY (transporter_id) REFERENCES transporter(transporter_id);
ALTER TABLE landed_cost ADD CONSTRAINT fk_landed_cost_expense_voucher_id FOREIGN KEY (expense_voucher_id) REFERENCES expense_voucher(expense_voucher_id);
ALTER TABLE landed_cost_allocation ADD CONSTRAINT fk_landed_cost_allocation_landed_cost_id FOREIGN KEY (landed_cost_id) REFERENCES landed_cost(landed_cost_id) ON DELETE CASCADE;
ALTER TABLE landed_cost_allocation ADD CONSTRAINT fk_landed_cost_allocation_grn_item_id FOREIGN KEY (grn_item_id) REFERENCES goods_receipt_item(grn_item_id);
ALTER TABLE e_invoice ADD CONSTRAINT fk_e_invoice_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE e_invoice ADD CONSTRAINT fk_e_invoice_sales_invoice_id FOREIGN KEY (sales_invoice_id) REFERENCES sales_invoice(sales_invoice_id);
ALTER TABLE e_invoice ADD CONSTRAINT fk_e_invoice_sales_return_id FOREIGN KEY (sales_return_id) REFERENCES sales_return(sales_return_id);
ALTER TABLE e_invoice ADD CONSTRAINT fk_e_invoice_purchase_return_id FOREIGN KEY (purchase_return_id) REFERENCES purchase_return(purchase_return_id);
ALTER TABLE e_invoice ADD CONSTRAINT fk_e_invoice_generated_by_id FOREIGN KEY (generated_by_id) REFERENCES app_user(user_id);
ALTER TABLE eway_bill ADD CONSTRAINT fk_eway_bill_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE eway_bill ADD CONSTRAINT fk_eway_bill_sales_invoice_id FOREIGN KEY (sales_invoice_id) REFERENCES sales_invoice(sales_invoice_id);
ALTER TABLE eway_bill ADD CONSTRAINT fk_eway_bill_purchase_invoice_id FOREIGN KEY (purchase_invoice_id) REFERENCES purchase_invoice(purchase_invoice_id);
ALTER TABLE eway_bill ADD CONSTRAINT fk_eway_bill_stock_transfer_id FOREIGN KEY (stock_transfer_id) REFERENCES stock_transfer(stock_transfer_id);
ALTER TABLE eway_bill ADD CONSTRAINT fk_eway_bill_shipment_id FOREIGN KEY (shipment_id) REFERENCES shipment(shipment_id);
ALTER TABLE eway_bill ADD CONSTRAINT fk_eway_bill_dispatch_from_party_id FOREIGN KEY (dispatch_from_party_id) REFERENCES party(party_id);
ALTER TABLE eway_bill ADD CONSTRAINT fk_eway_bill_ship_to_party_id FOREIGN KEY (ship_to_party_id) REFERENCES party(party_id);
ALTER TABLE eway_bill ADD CONSTRAINT fk_eway_bill_transporter_id FOREIGN KEY (transporter_id) REFERENCES transporter(transporter_id);
ALTER TABLE gst_return_period ADD CONSTRAINT fk_gst_return_period_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE gst_return_period ADD CONSTRAINT fk_gst_return_period_filed_by_id FOREIGN KEY (filed_by_id) REFERENCES app_user(user_id);
ALTER TABLE gstr2b_entry ADD CONSTRAINT fk_gstr2b_entry_gst_return_id FOREIGN KEY (gst_return_id) REFERENCES gst_return_period(gst_return_id);
ALTER TABLE gstr2b_entry ADD CONSTRAINT fk_gstr2b_entry_matched_purchase_invoice_id FOREIGN KEY (matched_purchase_invoice_id) REFERENCES purchase_invoice(purchase_invoice_id);

-- Foreign keys for tables from business_schema.pdf pages 101-118 (sections 29-30).

ALTER TABLE shift ADD CONSTRAINT fk_shift_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE employee_shift ADD CONSTRAINT fk_employee_shift_employee_id FOREIGN KEY (employee_id) REFERENCES employee(employee_id);
ALTER TABLE employee_shift ADD CONSTRAINT fk_employee_shift_shift_id FOREIGN KEY (shift_id) REFERENCES shift(shift_id);
ALTER TABLE holiday ADD CONSTRAINT fk_holiday_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE holiday ADD CONSTRAINT fk_holiday_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE attendance_punch ADD CONSTRAINT fk_attendance_punch_employee_id FOREIGN KEY (employee_id) REFERENCES employee(employee_id);
ALTER TABLE attendance_punch ADD CONSTRAINT fk_attendance_punch_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE attendance ADD CONSTRAINT fk_attendance_employee_id FOREIGN KEY (employee_id) REFERENCES employee(employee_id);
ALTER TABLE attendance ADD CONSTRAINT fk_attendance_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE attendance ADD CONSTRAINT fk_attendance_shift_id FOREIGN KEY (shift_id) REFERENCES shift(shift_id);
ALTER TABLE attendance ADD CONSTRAINT fk_attendance_marked_by_id FOREIGN KEY (marked_by_id) REFERENCES employee(employee_id);
ALTER TABLE attendance_monthly ADD CONSTRAINT fk_attendance_monthly_employee_id FOREIGN KEY (employee_id) REFERENCES employee(employee_id);
ALTER TABLE attendance_monthly ADD CONSTRAINT fk_attendance_monthly_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE attendance_monthly ADD CONSTRAINT fk_attendance_monthly_approved_by_id FOREIGN KEY (approved_by_id) REFERENCES employee(employee_id);
ALTER TABLE salary_component ADD CONSTRAINT fk_salary_component_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE salary_component ADD CONSTRAINT fk_salary_component_ledger_id FOREIGN KEY (ledger_id) REFERENCES ledger(ledger_id);
ALTER TABLE employee_salary_structure ADD CONSTRAINT fk_employee_salary_structure_employee_id FOREIGN KEY (employee_id) REFERENCES employee(employee_id);
ALTER TABLE employee_salary_structure ADD CONSTRAINT fk_employee_salary_structure_component_id FOREIGN KEY (component_id) REFERENCES salary_component(component_id);
ALTER TABLE leave_request ADD CONSTRAINT fk_leave_request_employee_id FOREIGN KEY (employee_id) REFERENCES employee(employee_id);
ALTER TABLE leave_request ADD CONSTRAINT fk_leave_request_approved_by_id FOREIGN KEY (approved_by_id) REFERENCES employee(employee_id);
ALTER TABLE salary_advance ADD CONSTRAINT fk_salary_advance_employee_id FOREIGN KEY (employee_id) REFERENCES employee(employee_id);
ALTER TABLE salary_advance ADD CONSTRAINT fk_salary_advance_payment_id FOREIGN KEY (payment_id) REFERENCES payment(payment_id);
ALTER TABLE payroll_run ADD CONSTRAINT fk_payroll_run_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE payroll_run ADD CONSTRAINT fk_payroll_run_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE payroll_run ADD CONSTRAINT fk_payroll_run_journal_id FOREIGN KEY (journal_id) REFERENCES journal_voucher(journal_id);
ALTER TABLE payroll_run ADD CONSTRAINT fk_payroll_run_approved_by_id FOREIGN KEY (approved_by_id) REFERENCES employee(employee_id);
ALTER TABLE payslip ADD CONSTRAINT fk_payslip_payroll_run_id FOREIGN KEY (payroll_run_id) REFERENCES payroll_run(payroll_run_id) ON DELETE CASCADE;
ALTER TABLE payslip ADD CONSTRAINT fk_payslip_employee_id FOREIGN KEY (employee_id) REFERENCES employee(employee_id);
ALTER TABLE payslip ADD CONSTRAINT fk_payslip_attendance_monthly_id FOREIGN KEY (attendance_monthly_id) REFERENCES attendance_monthly(attendance_monthly_id);
ALTER TABLE payslip ADD CONSTRAINT fk_payslip_payment_id FOREIGN KEY (payment_id) REFERENCES payment(payment_id);
ALTER TABLE payslip_line ADD CONSTRAINT fk_payslip_line_payslip_id FOREIGN KEY (payslip_id) REFERENCES payslip(payslip_id) ON DELETE CASCADE;
ALTER TABLE payslip_line ADD CONSTRAINT fk_payslip_line_component_id FOREIGN KEY (component_id) REFERENCES salary_component(component_id);
ALTER TABLE work_center ADD CONSTRAINT fk_work_center_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE work_center ADD CONSTRAINT fk_work_center_cost_center_id FOREIGN KEY (cost_center_id) REFERENCES cost_center(cost_center_id);
ALTER TABLE bom ADD CONSTRAINT fk_bom_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE bom ADD CONSTRAINT fk_bom_product_item_id FOREIGN KEY (product_item_id) REFERENCES item(item_id);
ALTER TABLE bom_item ADD CONSTRAINT fk_bom_item_bom_id FOREIGN KEY (bom_id) REFERENCES bom(bom_id) ON DELETE CASCADE;
ALTER TABLE bom_item ADD CONSTRAINT fk_bom_item_raw_item_id FOREIGN KEY (raw_item_id) REFERENCES item(item_id);
ALTER TABLE bom_item ADD CONSTRAINT fk_bom_item_unit_id FOREIGN KEY (unit_id) REFERENCES unit(unit_id);
ALTER TABLE bom_operation ADD CONSTRAINT fk_bom_operation_bom_id FOREIGN KEY (bom_id) REFERENCES bom(bom_id) ON DELETE CASCADE;
ALTER TABLE bom_operation ADD CONSTRAINT fk_bom_operation_work_center_id FOREIGN KEY (work_center_id) REFERENCES work_center(work_center_id);
ALTER TABLE production_order ADD CONSTRAINT fk_production_order_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE production_order ADD CONSTRAINT fk_production_order_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE production_order ADD CONSTRAINT fk_production_order_fy_id FOREIGN KEY (fy_id) REFERENCES financial_year(fy_id);
ALTER TABLE production_order ADD CONSTRAINT fk_production_order_product_item_id FOREIGN KEY (product_item_id) REFERENCES item(item_id);
ALTER TABLE production_order ADD CONSTRAINT fk_production_order_bom_id FOREIGN KEY (bom_id) REFERENCES bom(bom_id);
ALTER TABLE production_order ADD CONSTRAINT fk_production_order_rm_warehouse_id FOREIGN KEY (rm_warehouse_id) REFERENCES warehouse(warehouse_id);
ALTER TABLE production_order ADD CONSTRAINT fk_production_order_fg_warehouse_id FOREIGN KEY (fg_warehouse_id) REFERENCES warehouse(warehouse_id);
ALTER TABLE production_order ADD CONSTRAINT fk_production_order_sales_order_id FOREIGN KEY (sales_order_id) REFERENCES sales_order(sales_order_id);
ALTER TABLE production_order ADD CONSTRAINT fk_production_order_supervisor_id FOREIGN KEY (supervisor_id) REFERENCES employee(employee_id);
ALTER TABLE production_order ADD CONSTRAINT fk_production_order_cost_center_id FOREIGN KEY (cost_center_id) REFERENCES cost_center(cost_center_id);
ALTER TABLE material_issue ADD CONSTRAINT fk_material_issue_production_order_id FOREIGN KEY (production_order_id) REFERENCES production_order(production_order_id);
ALTER TABLE material_issue ADD CONSTRAINT fk_material_issue_warehouse_id FOREIGN KEY (warehouse_id) REFERENCES warehouse(warehouse_id);
ALTER TABLE material_issue ADD CONSTRAINT fk_material_issue_issued_by_id FOREIGN KEY (issued_by_id) REFERENCES employee(employee_id);
ALTER TABLE material_issue ADD CONSTRAINT fk_material_issue_received_by_id FOREIGN KEY (received_by_id) REFERENCES employee(employee_id);
ALTER TABLE material_issue_item ADD CONSTRAINT fk_material_issue_item_material_issue_id FOREIGN KEY (material_issue_id) REFERENCES material_issue(material_issue_id) ON DELETE CASCADE;
ALTER TABLE material_issue_item ADD CONSTRAINT fk_material_issue_item_item_id FOREIGN KEY (item_id) REFERENCES item(item_id);
ALTER TABLE production_entry ADD CONSTRAINT fk_production_entry_production_order_id FOREIGN KEY (production_order_id) REFERENCES production_order(production_order_id);
ALTER TABLE production_entry ADD CONSTRAINT fk_production_entry_warehouse_id FOREIGN KEY (warehouse_id) REFERENCES warehouse(warehouse_id);
ALTER TABLE production_entry ADD CONSTRAINT fk_production_entry_quality_checked_by_id FOREIGN KEY (quality_checked_by_id) REFERENCES employee(employee_id);
ALTER TABLE production_output ADD CONSTRAINT fk_production_output_production_entry_id FOREIGN KEY (production_entry_id) REFERENCES production_entry(production_entry_id) ON DELETE CASCADE;
ALTER TABLE production_output ADD CONSTRAINT fk_production_output_item_id FOREIGN KEY (item_id) REFERENCES item(item_id);

-- Foreign keys for sections 31-37 (PDF pages 119-159)
ALTER TABLE party_role ADD CONSTRAINT fk_party_role_party_id FOREIGN KEY (party_id) REFERENCES party(party_id) ON DELETE CASCADE;
ALTER TABLE party_profile ADD CONSTRAINT fk_party_profile_party_id FOREIGN KEY (party_id) REFERENCES party(party_id) ON DELETE CASCADE;
ALTER TABLE party_identity_document ADD CONSTRAINT fk_party_identity_document_party_id FOREIGN KEY (party_id) REFERENCES party(party_id) ON DELETE CASCADE;
ALTER TABLE party_identity_document ADD CONSTRAINT fk_party_identity_document_verified_by_id FOREIGN KEY (verified_by_id) REFERENCES app_user(user_id);
ALTER TABLE party_relationship ADD CONSTRAINT fk_party_relationship_party_id FOREIGN KEY (party_id) REFERENCES party(party_id) ON DELETE CASCADE;
ALTER TABLE party_relationship ADD CONSTRAINT fk_party_relationship_related_party_id FOREIGN KEY (related_party_id) REFERENCES party(party_id);
ALTER TABLE space ADD CONSTRAINT fk_space_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE space ADD CONSTRAINT fk_space_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE space ADD CONSTRAINT fk_space_floor_id FOREIGN KEY (floor_id) REFERENCES branch_floor(floor_id);
ALTER TABLE space ADD CONSTRAINT fk_space_parent_space_id FOREIGN KEY (parent_space_id) REFERENCES space(space_id);
ALTER TABLE space ADD CONSTRAINT fk_space_cost_center_id FOREIGN KEY (cost_center_id) REFERENCES cost_center(cost_center_id);
ALTER TABLE asset ADD CONSTRAINT fk_asset_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE asset ADD CONSTRAINT fk_asset_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE asset ADD CONSTRAINT fk_asset_floor_id FOREIGN KEY (floor_id) REFERENCES branch_floor(floor_id);
ALTER TABLE asset ADD CONSTRAINT fk_asset_space_id FOREIGN KEY (space_id) REFERENCES space(space_id);
ALTER TABLE asset ADD CONSTRAINT fk_asset_parent_asset_id FOREIGN KEY (parent_asset_id) REFERENCES asset(asset_id);
ALTER TABLE asset ADD CONSTRAINT fk_asset_vehicle_id FOREIGN KEY (vehicle_id) REFERENCES vehicle(vehicle_id);
ALTER TABLE asset ADD CONSTRAINT fk_asset_item_id FOREIGN KEY (item_id) REFERENCES item(item_id);
ALTER TABLE asset ADD CONSTRAINT fk_asset_supplier_party_id FOREIGN KEY (supplier_party_id) REFERENCES party(party_id);
ALTER TABLE asset ADD CONSTRAINT fk_asset_custodian_id FOREIGN KEY (custodian_id) REFERENCES employee(employee_id);
ALTER TABLE asset ADD CONSTRAINT fk_asset_cost_center_id FOREIGN KEY (cost_center_id) REFERENCES cost_center(cost_center_id);
ALTER TABLE asset_meter_reading ADD CONSTRAINT fk_asset_meter_reading_asset_id FOREIGN KEY (asset_id) REFERENCES asset(asset_id);
ALTER TABLE asset_meter_reading ADD CONSTRAINT fk_asset_meter_reading_recorded_by_id FOREIGN KEY (recorded_by_id) REFERENCES employee(employee_id);
ALTER TABLE credential ADD CONSTRAINT fk_credential_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE credential ADD CONSTRAINT fk_credential_employee_id FOREIGN KEY (employee_id) REFERENCES employee(employee_id);
ALTER TABLE credential ADD CONSTRAINT fk_credential_asset_id FOREIGN KEY (asset_id) REFERENCES asset(asset_id);
ALTER TABLE credential ADD CONSTRAINT fk_credential_party_id FOREIGN KEY (party_id) REFERENCES party(party_id);
ALTER TABLE contract ADD CONSTRAINT fk_contract_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE contract ADD CONSTRAINT fk_contract_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE contract ADD CONSTRAINT fk_contract_party_id FOREIGN KEY (party_id) REFERENCES party(party_id);
ALTER TABLE contract ADD CONSTRAINT fk_contract_item_id FOREIGN KEY (item_id) REFERENCES item(item_id);
ALTER TABLE contract ADD CONSTRAINT fk_contract_space_id FOREIGN KEY (space_id) REFERENCES space(space_id);
ALTER TABLE contract ADD CONSTRAINT fk_contract_asset_id FOREIGN KEY (asset_id) REFERENCES asset(asset_id);
ALTER TABLE contract ADD CONSTRAINT fk_contract_parent_contract_id FOREIGN KEY (parent_contract_id) REFERENCES contract(contract_id);
ALTER TABLE contract ADD CONSTRAINT fk_contract_cost_center_id FOREIGN KEY (cost_center_id) REFERENCES cost_center(cost_center_id);
ALTER TABLE contract_party ADD CONSTRAINT fk_contract_party_contract_id FOREIGN KEY (contract_id) REFERENCES contract(contract_id) ON DELETE CASCADE;
ALTER TABLE contract_party ADD CONSTRAINT fk_contract_party_party_id FOREIGN KEY (party_id) REFERENCES party(party_id);
ALTER TABLE billing_schedule ADD CONSTRAINT fk_billing_schedule_contract_id FOREIGN KEY (contract_id) REFERENCES contract(contract_id) ON DELETE CASCADE;
ALTER TABLE billing_schedule ADD CONSTRAINT fk_billing_schedule_sales_invoice_id FOREIGN KEY (sales_invoice_id) REFERENCES sales_invoice(sales_invoice_id);
ALTER TABLE usage_record ADD CONSTRAINT fk_usage_record_contract_id FOREIGN KEY (contract_id) REFERENCES contract(contract_id);
ALTER TABLE usage_record ADD CONSTRAINT fk_usage_record_billing_line_id FOREIGN KEY (billing_line_id) REFERENCES billing_schedule(billing_line_id);
ALTER TABLE contract_transaction ADD CONSTRAINT fk_contract_transaction_contract_id FOREIGN KEY (contract_id) REFERENCES contract(contract_id);
ALTER TABLE contract_transaction ADD CONSTRAINT fk_contract_transaction_billing_line_id FOREIGN KEY (billing_line_id) REFERENCES billing_schedule(billing_line_id);
ALTER TABLE contract_transaction ADD CONSTRAINT fk_contract_transaction_payment_id FOREIGN KEY (payment_id) REFERENCES payment(payment_id);
ALTER TABLE claim ADD CONSTRAINT fk_claim_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE claim ADD CONSTRAINT fk_claim_contract_id FOREIGN KEY (contract_id) REFERENCES contract(contract_id);
ALTER TABLE claim ADD CONSTRAINT fk_claim_claimant_party_id FOREIGN KEY (claimant_party_id) REFERENCES party(party_id);
ALTER TABLE claim ADD CONSTRAINT fk_claim_payee_party_id FOREIGN KEY (payee_party_id) REFERENCES party(party_id);
ALTER TABLE claim ADD CONSTRAINT fk_claim_handled_by_id FOREIGN KEY (handled_by_id) REFERENCES employee(employee_id);
ALTER TABLE maintenance_schedule ADD CONSTRAINT fk_maintenance_schedule_asset_id FOREIGN KEY (asset_id) REFERENCES asset(asset_id);
ALTER TABLE maintenance_schedule ADD CONSTRAINT fk_maintenance_schedule_assigned_employee_id FOREIGN KEY (assigned_employee_id) REFERENCES employee(employee_id);
ALTER TABLE maintenance_schedule ADD CONSTRAINT fk_maintenance_schedule_contract_id FOREIGN KEY (contract_id) REFERENCES contract(contract_id);
ALTER TABLE work_order ADD CONSTRAINT fk_work_order_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE work_order ADD CONSTRAINT fk_work_order_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE work_order ADD CONSTRAINT fk_work_order_floor_id FOREIGN KEY (floor_id) REFERENCES branch_floor(floor_id);
ALTER TABLE work_order ADD CONSTRAINT fk_work_order_space_id FOREIGN KEY (space_id) REFERENCES space(space_id);
ALTER TABLE work_order ADD CONSTRAINT fk_work_order_asset_id FOREIGN KEY (asset_id) REFERENCES asset(asset_id);
ALTER TABLE work_order ADD CONSTRAINT fk_work_order_schedule_id FOREIGN KEY (schedule_id) REFERENCES maintenance_schedule(schedule_id);
ALTER TABLE work_order ADD CONSTRAINT fk_work_order_parent_work_order_id FOREIGN KEY (parent_work_order_id) REFERENCES work_order(work_order_id);
ALTER TABLE work_order ADD CONSTRAINT fk_work_order_raised_by_id FOREIGN KEY (raised_by_id) REFERENCES employee(employee_id);
ALTER TABLE work_order ADD CONSTRAINT fk_work_order_assigned_to_id FOREIGN KEY (assigned_to_id) REFERENCES employee(employee_id);
ALTER TABLE work_order ADD CONSTRAINT fk_work_order_vendor_party_id FOREIGN KEY (vendor_party_id) REFERENCES party(party_id);
ALTER TABLE work_order ADD CONSTRAINT fk_work_order_contract_id FOREIGN KEY (contract_id) REFERENCES contract(contract_id);
ALTER TABLE work_order ADD CONSTRAINT fk_work_order_released_by_id FOREIGN KEY (released_by_id) REFERENCES employee(employee_id);
ALTER TABLE work_order ADD CONSTRAINT fk_work_order_release_credential_id FOREIGN KEY (release_credential_id) REFERENCES credential(credential_id);
ALTER TABLE work_order ADD CONSTRAINT fk_work_order_expense_voucher_id FOREIGN KEY (expense_voucher_id) REFERENCES expense_voucher(expense_voucher_id);
ALTER TABLE work_order_task ADD CONSTRAINT fk_work_order_task_work_order_id FOREIGN KEY (work_order_id) REFERENCES work_order(work_order_id) ON DELETE CASCADE;
ALTER TABLE work_order_task ADD CONSTRAINT fk_work_order_task_done_by_id FOREIGN KEY (done_by_id) REFERENCES employee(employee_id);
ALTER TABLE work_order_part ADD CONSTRAINT fk_work_order_part_work_order_id FOREIGN KEY (work_order_id) REFERENCES work_order(work_order_id) ON DELETE CASCADE;
ALTER TABLE work_order_part ADD CONSTRAINT fk_work_order_part_item_id FOREIGN KEY (item_id) REFERENCES item(item_id);
ALTER TABLE work_order_part ADD CONSTRAINT fk_work_order_part_warehouse_id FOREIGN KEY (warehouse_id) REFERENCES warehouse(warehouse_id);
ALTER TABLE utility_meter ADD CONSTRAINT fk_utility_meter_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE utility_meter ADD CONSTRAINT fk_utility_meter_asset_id FOREIGN KEY (asset_id) REFERENCES asset(asset_id);
ALTER TABLE utility_reading ADD CONSTRAINT fk_utility_reading_meter_id FOREIGN KEY (meter_id) REFERENCES utility_meter(meter_id);
ALTER TABLE utility_reading ADD CONSTRAINT fk_utility_reading_expense_voucher_id FOREIGN KEY (expense_voucher_id) REFERENCES expense_voucher(expense_voucher_id);
ALTER TABLE utility_reading ADD CONSTRAINT fk_utility_reading_recorded_by_id FOREIGN KEY (recorded_by_id) REFERENCES employee(employee_id);
ALTER TABLE schedule_template ADD CONSTRAINT fk_schedule_template_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE schedule_template ADD CONSTRAINT fk_schedule_template_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE schedule_template ADD CONSTRAINT fk_schedule_template_item_id FOREIGN KEY (item_id) REFERENCES item(item_id);
ALTER TABLE schedule_template ADD CONSTRAINT fk_schedule_template_default_space_id FOREIGN KEY (default_space_id) REFERENCES space(space_id);
ALTER TABLE scheduled_event ADD CONSTRAINT fk_scheduled_event_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE scheduled_event ADD CONSTRAINT fk_scheduled_event_template_id FOREIGN KEY (template_id) REFERENCES schedule_template(template_id);
ALTER TABLE scheduled_event ADD CONSTRAINT fk_scheduled_event_space_id FOREIGN KEY (space_id) REFERENCES space(space_id);
ALTER TABLE event_resource ADD CONSTRAINT fk_event_resource_event_id FOREIGN KEY (event_id) REFERENCES scheduled_event(event_id) ON DELETE CASCADE;
ALTER TABLE event_resource ADD CONSTRAINT fk_event_resource_employee_id FOREIGN KEY (employee_id) REFERENCES employee(employee_id);
ALTER TABLE event_resource ADD CONSTRAINT fk_event_resource_asset_id FOREIGN KEY (asset_id) REFERENCES asset(asset_id);
ALTER TABLE event_resource ADD CONSTRAINT fk_event_resource_space_id FOREIGN KEY (space_id) REFERENCES space(space_id);
ALTER TABLE event_resource ADD CONSTRAINT fk_event_resource_vehicle_id FOREIGN KEY (vehicle_id) REFERENCES vehicle(vehicle_id);
ALTER TABLE booking ADD CONSTRAINT fk_booking_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE booking ADD CONSTRAINT fk_booking_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE booking ADD CONSTRAINT fk_booking_party_id FOREIGN KEY (party_id) REFERENCES party(party_id);
ALTER TABLE booking ADD CONSTRAINT fk_booking_event_id FOREIGN KEY (event_id) REFERENCES scheduled_event(event_id);
ALTER TABLE booking ADD CONSTRAINT fk_booking_space_id FOREIGN KEY (space_id) REFERENCES space(space_id);
ALTER TABLE booking ADD CONSTRAINT fk_booking_contract_id FOREIGN KEY (contract_id) REFERENCES contract(contract_id);
ALTER TABLE booking ADD CONSTRAINT fk_booking_sales_order_id FOREIGN KEY (sales_order_id) REFERENCES sales_order(sales_order_id);
ALTER TABLE booking ADD CONSTRAINT fk_booking_created_by_id FOREIGN KEY (created_by_id) REFERENCES app_user(user_id);
ALTER TABLE booking_line ADD CONSTRAINT fk_booking_line_booking_id FOREIGN KEY (booking_id) REFERENCES booking(booking_id) ON DELETE CASCADE;
ALTER TABLE booking_line ADD CONSTRAINT fk_booking_line_guest_party_id FOREIGN KEY (guest_party_id) REFERENCES party(party_id);
ALTER TABLE booking_line ADD CONSTRAINT fk_booking_line_item_id FOREIGN KEY (item_id) REFERENCES item(item_id);
ALTER TABLE booking_line ADD CONSTRAINT fk_booking_line_space_id FOREIGN KEY (space_id) REFERENCES space(space_id);
ALTER TABLE event_attendance ADD CONSTRAINT fk_event_attendance_event_id FOREIGN KEY (event_id) REFERENCES scheduled_event(event_id);
ALTER TABLE event_attendance ADD CONSTRAINT fk_event_attendance_party_id FOREIGN KEY (party_id) REFERENCES party(party_id);
ALTER TABLE event_attendance ADD CONSTRAINT fk_event_attendance_booking_line_id FOREIGN KEY (booking_line_id) REFERENCES booking_line(booking_line_id);
ALTER TABLE event_attendance ADD CONSTRAINT fk_event_attendance_marked_by_id FOREIGN KEY (marked_by_id) REFERENCES employee(employee_id);
ALTER TABLE case_record ADD CONSTRAINT fk_case_record_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE case_record ADD CONSTRAINT fk_case_record_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE case_record ADD CONSTRAINT fk_case_record_party_id FOREIGN KEY (party_id) REFERENCES party(party_id);
ALTER TABLE case_record ADD CONSTRAINT fk_case_record_booking_id FOREIGN KEY (booking_id) REFERENCES booking(booking_id);
ALTER TABLE case_record ADD CONSTRAINT fk_case_record_contract_id FOREIGN KEY (contract_id) REFERENCES contract(contract_id);
ALTER TABLE case_record ADD CONSTRAINT fk_case_record_assigned_to_id FOREIGN KEY (assigned_to_id) REFERENCES employee(employee_id);
ALTER TABLE case_entry ADD CONSTRAINT fk_case_entry_case_id FOREIGN KEY (case_id) REFERENCES case_record(case_id) ON DELETE CASCADE;
ALTER TABLE case_entry ADD CONSTRAINT fk_case_entry_item_id FOREIGN KEY (item_id) REFERENCES item(item_id);
ALTER TABLE case_entry ADD CONSTRAINT fk_case_entry_recorded_by_id FOREIGN KEY (recorded_by_id) REFERENCES employee(employee_id);
ALTER TABLE assessment ADD CONSTRAINT fk_assessment_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE assessment ADD CONSTRAINT fk_assessment_item_id FOREIGN KEY (item_id) REFERENCES item(item_id);
ALTER TABLE assessment ADD CONSTRAINT fk_assessment_event_id FOREIGN KEY (event_id) REFERENCES scheduled_event(event_id);
ALTER TABLE assessment_result ADD CONSTRAINT fk_assessment_result_assessment_id FOREIGN KEY (assessment_id) REFERENCES assessment(assessment_id);
ALTER TABLE assessment_result ADD CONSTRAINT fk_assessment_result_party_id FOREIGN KEY (party_id) REFERENCES party(party_id);
ALTER TABLE assessment_result ADD CONSTRAINT fk_assessment_result_case_id FOREIGN KEY (case_id) REFERENCES case_record(case_id);
ALTER TABLE assessment_result ADD CONSTRAINT fk_assessment_result_recorded_by_id FOREIGN KEY (recorded_by_id) REFERENCES employee(employee_id);
ALTER TABLE item_branch_listing ADD CONSTRAINT fk_item_branch_listing_item_id FOREIGN KEY (item_id) REFERENCES item(item_id);
ALTER TABLE item_branch_listing ADD CONSTRAINT fk_item_branch_listing_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE item_branch_listing ADD CONSTRAINT fk_item_branch_listing_updated_by_id FOREIGN KEY (updated_by_id) REFERENCES employee(employee_id);
ALTER TABLE item_image ADD CONSTRAINT fk_item_image_item_id FOREIGN KEY (item_id) REFERENCES item(item_id) ON DELETE CASCADE;
ALTER TABLE branch_delivery_area ADD CONSTRAINT fk_branch_delivery_area_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE online_customer_account ADD CONSTRAINT fk_online_customer_account_party_id FOREIGN KEY (party_id) REFERENCES party(party_id);
ALTER TABLE online_customer_account ADD CONSTRAINT fk_online_customer_account_preferred_branch_id FOREIGN KEY (preferred_branch_id) REFERENCES branch(branch_id);
ALTER TABLE online_customer_account ADD CONSTRAINT fk_online_customer_account_default_address_id FOREIGN KEY (default_address_id) REFERENCES party_address(address_id);
ALTER TABLE coupon ADD CONSTRAINT fk_coupon_company_id FOREIGN KEY (company_id) REFERENCES company(company_id);
ALTER TABLE coupon ADD CONSTRAINT fk_coupon_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE cart ADD CONSTRAINT fk_cart_account_id FOREIGN KEY (account_id) REFERENCES online_customer_account(account_id);
ALTER TABLE cart ADD CONSTRAINT fk_cart_branch_id FOREIGN KEY (branch_id) REFERENCES branch(branch_id);
ALTER TABLE cart ADD CONSTRAINT fk_cart_coupon_id FOREIGN KEY (coupon_id) REFERENCES coupon(coupon_id);
ALTER TABLE cart ADD CONSTRAINT fk_cart_delivery_address_id FOREIGN KEY (delivery_address_id) REFERENCES party_address(address_id);
ALTER TABLE cart ADD CONSTRAINT fk_cart_converted_sales_order_id FOREIGN KEY (converted_sales_order_id) REFERENCES sales_order(sales_order_id);
ALTER TABLE cart_item ADD CONSTRAINT fk_cart_item_cart_id FOREIGN KEY (cart_id) REFERENCES cart(cart_id) ON DELETE CASCADE;
ALTER TABLE cart_item ADD CONSTRAINT fk_cart_item_item_id FOREIGN KEY (item_id) REFERENCES item(item_id);
ALTER TABLE online_payment_transaction ADD CONSTRAINT fk_online_payment_transaction_sales_order_id FOREIGN KEY (sales_order_id) REFERENCES sales_order(sales_order_id);
ALTER TABLE online_payment_transaction ADD CONSTRAINT fk_online_payment_transaction_payment_id FOREIGN KEY (payment_id) REFERENCES payment(payment_id);
ALTER TABLE online_order_status_history ADD CONSTRAINT fk_online_order_status_history_sales_order_id FOREIGN KEY (sales_order_id) REFERENCES sales_order(sales_order_id);
ALTER TABLE online_order_status_history ADD CONSTRAINT fk_online_order_status_history_changed_by_id FOREIGN KEY (changed_by_id) REFERENCES employee(employee_id);
ALTER TABLE online_order_status_history ADD CONSTRAINT fk_online_order_status_history_shipment_id FOREIGN KEY (shipment_id) REFERENCES shipment(shipment_id);
