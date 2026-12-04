-- Indexes from business_schema.pdf (Indexes list).

-- Indexes (PDF page 162)
CREATE INDEX ix_emp_branch ON employee (branch_id);
CREATE INDEX ix_login_user_time ON user_login_log (user_id, login_at);
CREATE INDEX ix_party_mobile ON party (mobile_number);
CREATE INDEX ix_party_tax ON party (tax_number);
CREATE INDEX ix_alloc_si ON payment_allocation (sales_invoice_id);
CREATE INDEX ix_alloc_pi ON payment_allocation (purchase_invoice_id);
CREATE INDEX ix_split_invoice ON invoice_payment_split (sales_invoice_id);
CREATE INDEX ix_le_ledger_date ON ledger_entry (ledger_id, entry_date);
CREATE INDEX ix_le_branch_date ON ledger_entry (branch_id, entry_date);
CREATE INDEX ix_le_voucher ON ledger_entry (voucher_type, voucher_id);
CREATE INDEX ix_le_party ON ledger_entry (party_id);
CREATE INDEX ix_si_branch_date ON sales_invoice (branch_id, invoice_date);
CREATE INDEX ix_si_customer ON sales_invoice (customer_id);
CREATE INDEX ix_pi_branch_date ON purchase_invoice (branch_id, invoice_date);
CREATE INDEX ix_pi_supplier ON purchase_invoice (supplier_id);
CREATE INDEX ix_pay_branch_dt ON payment (branch_id, voucher_date);
CREATE INDEX ix_cost_alloc_cc ON cost_allocation (cost_center_id);
CREATE INDEX ix_bsl_statement ON bank_statement_line (statement_id, txn_date);
CREATE INDEX ix_cheque_status_date ON cheque_register (status, cheque_date);
CREATE INDEX ix_dal_doc ON document_activity_log (document_type, document_id);
CREATE INDEX ix_dal_emp ON document_activity_log (employee_id, action_time);
CREATE INDEX ix_sl_item_wh ON stock_ledger (item_id, warehouse_id, entry_date);
CREATE INDEX ix_ship_event ON shipment_event (shipment_id, event_time);
CREATE INDEX ix_punch_emp_time ON attendance_punch (employee_id, punch_time);
CREATE INDEX ix_credential_expiry ON credential (expiry_date);
CREATE INDEX ix_contract_party ON contract (party_id, status);
CREATE INDEX ix_billing_due ON billing_schedule (status, due_date);
CREATE INDEX ix_ctxn_contract_date ON contract_transaction (contract_id, txn_date);
CREATE INDEX ix_wo_status ON work_order (branch_id, status);
CREATE INDEX ix_event_date ON scheduled_event (event_date);
CREATE INDEX ix_booking_space_time ON booking (space_id, start_at);
CREATE INDEX ix_cart_account ON cart (account_id, status);
CREATE INDEX ix_oosh_order ON online_order_status_history (sales_order_id, status_time);
