# Final Supabase Schema Reference (`public` Schema)

> Complete snapshot of the live Supabase `public` schema stored for permanent reference.

- **Total Tables**: 199
- **Total Functions / RPCs**: 49

## Table of Contents

### Tables

1. [`account_subscriptions`](#table-account_subscriptions)
2. [`accounts`](#table-accounts)
3. [`agri_cold_storage`](#table-agri_cold_storage)
4. [`agri_crop_cycles`](#table-agri_crop_cycles)
5. [`agri_harvests`](#table-agri_harvests)
6. [`agri_livestock`](#table-agri_livestock)
7. [`agri_milking_logs`](#table-agri_milking_logs)
8. [`agri_parcels`](#table-agri_parcels)
9. [`agri_sales`](#table-agri_sales)
10. [`agri_staff`](#table-agri_staff)
11. [`agri_stock_items`](#table-agri_stock_items)
12. [`agri_treatments`](#table-agri_treatments)
13. [`appointments`](#table-appointments)
14. [`branch_modules`](#table-branch_modules)
15. [`branches`](#table-branches)
16. [`btp_boq_items`](#table-btp_boq_items)
17. [`btp_cacobatph_dossiers`](#table-btp_cacobatph_dossiers)
18. [`btp_daily_logs`](#table-btp_daily_logs)
19. [`btp_decomptes`](#table-btp_decomptes)
20. [`btp_equipment`](#table-btp_equipment)
21. [`btp_materials`](#table-btp_materials)
22. [`btp_projects`](#table-btp_projects)
23. [`btp_safety_incidents`](#table-btp_safety_incidents)
24. [`btp_staff`](#table-btp_staff)
25. [`btp_subcontract_claims`](#table-btp_subcontract_claims)
26. [`btp_subcontractors`](#table-btp_subcontractors)
27. [`businesses`](#table-businesses)
28. [`daily_history_summaries`](#table-daily_history_summaries)
29. [`dashboard_snapshots`](#table-dashboard_snapshots)
30. [`devices`](#table-devices)
31. [`edu_admissions`](#table-edu_admissions)
32. [`edu_attendance`](#table-edu_attendance)
33. [`edu_certificates`](#table-edu_certificates)
34. [`edu_classrooms`](#table-edu_classrooms)
35. [`edu_cohorts`](#table-edu_cohorts)
36. [`edu_courses`](#table-edu_courses)
37. [`edu_enrollments`](#table-edu_enrollments)
38. [`edu_grades`](#table-edu_grades)
39. [`edu_sessions`](#table-edu_sessions)
40. [`edu_staff`](#table-edu_staff)
41. [`edu_students`](#table-edu_students)
42. [`freelance_active_timers`](#table-freelance_active_timers)
43. [`freelance_clients`](#table-freelance_clients)
44. [`freelance_deliverables`](#table-freelance_deliverables)
45. [`freelance_expenses`](#table-freelance_expenses)
46. [`freelance_invoice_items`](#table-freelance_invoice_items)
47. [`freelance_invoices`](#table-freelance_invoices)
48. [`freelance_projects`](#table-freelance_projects)
49. [`freelance_proposals`](#table-freelance_proposals)
50. [`freelance_services`](#table-freelance_services)
51. [`freelance_staff`](#table-freelance_staff)
52. [`freelance_time_logs`](#table-freelance_time_logs)
53. [`garage_bays`](#table-garage_bays)
54. [`garage_fleet_contracts`](#table-garage_fleet_contracts)
55. [`garage_invoices`](#table-garage_invoices)
56. [`garage_part_requisitions`](#table-garage_part_requisitions)
57. [`garage_parts`](#table-garage_parts)
58. [`garage_purchase_orders`](#table-garage_purchase_orders)
59. [`garage_staff`](#table-garage_staff)
60. [`garage_suppliers`](#table-garage_suppliers)
61. [`garage_vehicles`](#table-garage_vehicles)
62. [`garage_work_order_items`](#table-garage_work_order_items)
63. [`garage_work_orders`](#table-garage_work_orders)
64. [`gym_check_ins`](#table-gym_check_ins)
65. [`gym_members`](#table-gym_members)
66. [`gym_plans`](#table-gym_plans)
67. [`gym_products`](#table-gym_products)
68. [`gym_registration_leads`](#table-gym_registration_leads)
69. [`gym_registrations`](#table-gym_registrations)
70. [`gym_sale_items`](#table-gym_sale_items)
71. [`gym_sales`](#table-gym_sales)
72. [`gym_schedule_events`](#table-gym_schedule_events)
73. [`gym_staff`](#table-gym_staff)
74. [`gym_walk_in_tickets`](#table-gym_walk_in_tickets)
75. [`immutable_audit_logs`](#table-immutable_audit_logs)
76. [`legal_cash_receipts`](#table-legal_cash_receipts)
77. [`legal_clients`](#table-legal_clients)
78. [`legal_deadlines`](#table-legal_deadlines)
79. [`legal_disbursements`](#table-legal_disbursements)
80. [`legal_documents`](#table-legal_documents)
81. [`legal_escrow_movements`](#table-legal_escrow_movements)
82. [`legal_hearings`](#table-legal_hearings)
83. [`legal_invoices`](#table-legal_invoices)
84. [`legal_matters`](#table-legal_matters)
85. [`legal_staff`](#table-legal_staff)
86. [`legal_time_entries`](#table-legal_time_entries)
87. [`license_vouchers`](#table-license_vouchers)
88. [`logistics_courier_bags`](#table-logistics_courier_bags)
89. [`logistics_discharges`](#table-logistics_discharges)
90. [`logistics_drivers`](#table-logistics_drivers)
91. [`logistics_fleet`](#table-logistics_fleet)
92. [`logistics_merchants`](#table-logistics_merchants)
93. [`logistics_parcel_events`](#table-logistics_parcel_events)
94. [`logistics_parcels`](#table-logistics_parcels)
95. [`logistics_remittances`](#table-logistics_remittances)
96. [`logistics_staff`](#table-logistics_staff)
97. [`logistics_tickets`](#table-logistics_tickets)
98. [`logistics_wilaya_tariffs`](#table-logistics_wilaya_tariffs)
99. [`medical_appointments`](#table-medical_appointments)
100. [`medical_consultations`](#table-medical_consultations)
101. [`medical_consumables`](#table-medical_consumables)
102. [`medical_departments`](#table-medical_departments)
103. [`medical_invoices`](#table-medical_invoices)
104. [`medical_patients`](#table-medical_patients)
105. [`medical_staff`](#table-medical_staff)
106. [`members`](#table-members)
107. [`members_directory`](#table-members_directory)
108. [`mfg_batches`](#table-mfg_batches)
109. [`mfg_bom_ingredients`](#table-mfg_bom_ingredients)
110. [`mfg_bom_recipes`](#table-mfg_bom_recipes)
111. [`mfg_material_vouchers`](#table-mfg_material_vouchers)
112. [`mfg_orders`](#table-mfg_orders)
113. [`mfg_qc_inspections`](#table-mfg_qc_inspections)
114. [`mfg_raw_materials`](#table-mfg_raw_materials)
115. [`mfg_staff`](#table-mfg_staff)
116. [`mfg_workstation_logs`](#table-mfg_workstation_logs)
117. [`mfg_workstations`](#table-mfg_workstations)
118. [`modules`](#table-modules)
119. [`payroll_records`](#table-payroll_records)
120. [`pm_attendances`](#table-pm_attendances)
121. [`pm_bat_deliverables`](#table-pm_bat_deliverables)
122. [`pm_ccp_slips`](#table-pm_ccp_slips)
123. [`pm_clients`](#table-pm_clients)
124. [`pm_collateral_catalog`](#table-pm_collateral_catalog)
125. [`pm_equipment_stock`](#table-pm_equipment_stock)
126. [`pm_expenses`](#table-pm_expenses)
127. [`pm_milestones`](#table-pm_milestones)
128. [`pm_mission_staff`](#table-pm_mission_staff)
129. [`pm_missions`](#table-pm_missions)
130. [`pm_payroll_batches`](#table-pm_payroll_batches)
131. [`pm_print_orders`](#table-pm_print_orders)
132. [`pm_projects`](#table-pm_projects)
133. [`pm_staff`](#table-pm_staff)
134. [`pm_talents`](#table-pm_talents)
135. [`pos_customers`](#table-pos_customers)
136. [`pos_parked_orders`](#table-pos_parked_orders)
137. [`pos_products`](#table-pos_products)
138. [`pos_receipt_configs`](#table-pos_receipt_configs)
139. [`pos_sale_items`](#table-pos_sale_items)
140. [`pos_sales`](#table-pos_sales)
141. [`pos_staff`](#table-pos_staff)
142. [`pos_stock_movements`](#table-pos_stock_movements)
143. [`products`](#table-products)
144. [`re_clients`](#table-re_clients)
145. [`re_inspections`](#table-re_inspections)
146. [`re_leads`](#table-re_leads)
147. [`re_leases`](#table-re_leases)
148. [`re_mandates`](#table-re_mandates)
149. [`re_owner_ledger`](#table-re_owner_ledger)
150. [`re_properties`](#table-re_properties)
151. [`re_rent_schedules`](#table-re_rent_schedules)
152. [`re_sales`](#table-re_sales)
153. [`re_staff`](#table-re_staff)
154. [`re_visits`](#table-re_visits)
155. [`registration_requests`](#table-registration_requests)
156. [`registrations`](#table-registrations)
157. [`rental_booking_addons`](#table-rental_booking_addons)
158. [`rental_bookings`](#table-rental_bookings)
159. [`rental_renters`](#table-rental_renters)
160. [`rental_security_deposits`](#table-rental_security_deposits)
161. [`rental_staff`](#table-rental_staff)
162. [`rental_units`](#table-rental_units)
163. [`sale_items`](#table-sale_items)
164. [`sales`](#table-sales)
165. [`salon_appointments`](#table-salon_appointments)
166. [`salon_chair_stations`](#table-salon_chair_stations)
167. [`salon_clients`](#table-salon_clients)
168. [`salon_consent_forms`](#table-salon_consent_forms)
169. [`salon_gift_cards`](#table-salon_gift_cards)
170. [`salon_hammam_sessions`](#table-salon_hammam_sessions)
171. [`salon_loyalty_ledger`](#table-salon_loyalty_ledger)
172. [`salon_prepaid_packages`](#table-salon_prepaid_packages)
173. [`salon_products`](#table-salon_products)
174. [`salon_sale_items`](#table-salon_sale_items)
175. [`salon_sales`](#table-salon_sales)
176. [`salon_services`](#table-salon_services)
177. [`salon_staff`](#table-salon_staff)
178. [`salon_stylist_payouts`](#table-salon_stylist_payouts)
179. [`salon_stylist_schedules`](#table-salon_stylist_schedules)
180. [`salon_workstations`](#table-salon_workstations)
181. [`staff`](#table-staff)
182. [`staff_attendance_logs`](#table-staff_attendance_logs)
183. [`staff_branch_assignments`](#table-staff_branch_assignments)
184. [`staff_module_permissions`](#table-staff_module_permissions)
185. [`staff_payroll_runs`](#table-staff_payroll_runs)
186. [`staff_payroll_slips`](#table-staff_payroll_slips)
187. [`staff_salary_advances`](#table-staff_salary_advances)
188. [`subscription_plans`](#table-subscription_plans)
189. [`trading_b2b_clients`](#table-trading_b2b_clients)
190. [`trading_b2b_suppliers`](#table-trading_b2b_suppliers)
191. [`trading_commercial_doc_items`](#table-trading_commercial_doc_items)
192. [`trading_commercial_docs`](#table-trading_commercial_docs)
193. [`trading_products`](#table-trading_products)
194. [`trading_purchase_doc_items`](#table-trading_purchase_doc_items)
195. [`trading_purchase_docs`](#table-trading_purchase_docs)
196. [`trading_staff`](#table-trading_staff)
197. [`trading_stock_voucher_items`](#table-trading_stock_voucher_items)
198. [`trading_stock_vouchers`](#table-trading_stock_vouchers)
199. [`trading_warehouses`](#table-trading_warehouses)

### Functions & RPCs

1. `admin_activate_account(p_email text, p_tier_rank integer, p_admin_secret text, p_notes text)` -> `jsonb`
2. `can_access_branch(p_branch_id uuid)` -> `boolean`
3. `cancel_salon_appointment_with_deposit(p_appointment_id uuid, p_cancelled_at timestamp with time zone, p_new_status text)` -> `jsonb`
4. `check_device_registration(p_hardware_id text)` -> `jsonb`
5. `check_subscription_status(p_hardware_id text)` -> `jsonb`
6. `create_branch(p_account_id uuid, p_business_id uuid, p_name text, p_address text, p_phone text)` -> `jsonb`
7. `create_business(p_account_id uuid, p_name text, p_category text, p_address text, p_phone text)` -> `jsonb`
8. `fn_agri_validate_harvest_dar()` -> `trigger`
9. `fn_agri_validate_milking_withholding()` -> `trigger`
10. `fn_agri_validate_treatment()` -> `trigger`
11. `fn_audit_log_mutation()` -> `trigger`
12. `fn_enforce_traceability_envelope()` -> `trigger`
13. `fn_rental_check_booking_overlap()` -> `trigger`
14. `fn_salon_enforce_optimistic_version()` -> `trigger`
15. `fn_sync_resolve_branch_hierarchy()` -> `trigger`
16. `garage_assign_bay(p_bay_id uuid, p_work_order_id uuid, p_mechanic_name text)` -> `jsonb`
17. `garage_release_bay(p_bay_id uuid)` -> `jsonb`
18. `garage_requisition_part(p_work_order_id uuid, p_part_id uuid, p_quantity numeric)` -> `jsonb`
19. `generate_license_vouchers(p_tier_rank integer, p_count integer, p_admin_secret text, p_notes text)` -> `jsonb`
20. `get_auth_account_id()` -> `uuid`
21. `get_auth_staff_id()` -> `uuid`
22. `get_staff_context(p_account_id uuid, p_staff_id uuid)` -> `jsonb`
23. `get_staff_for_sync(p_account_id uuid, p_facility_id uuid, p_updated_after timestamp with time zone)` -> `jsonb`
24. `get_staff_profiles(p_email text)` -> `TABLE(id uuid, full_name text, email text, role text, role_rank integer, has_pin boolean, account_id uuid, branch_id uuid)`
25. `get_tenant_facilities(p_tenant_id uuid)` -> `jsonb`
26. `gym_record_check_in(p_branch_id uuid, p_member_id uuid, p_method text, p_device_id text)` -> `jsonb`
27. `is_tenant_admin()` -> `boolean`
28. `is_tenant_owner()` -> `boolean`
29. `legal_escrow_movement(p_client_id uuid, p_matter_id uuid, p_movement_type text, p_amount_dzd numeric, p_reference text, p_notes text)` -> `jsonb`
30. `logistics_seal_bag(p_bag_id uuid, p_seal_number text, p_parcel_ids uuid[])` -> `jsonb`
31. `mfg_process_material_voucher(p_branch_id uuid, p_voucher_number text, p_order_id uuid, p_material_id uuid, p_voucher_type text, p_quantity numeric, p_operator_name text, p_notes text)` -> `jsonb`
32. `onboard_owner_account(p_owner_id uuid, p_full_name text, p_email text, p_business_name text, p_branch_name text, p_category text, p_hardware_id text, p_device_label text, p_address text, p_phone text, p_voucher_code text, p_modules text[])` -> `jsonb`
33. `onboard_owner_account(p_owner_id uuid, p_full_name text, p_email text, p_business_name text, p_branch_name text, p_category text, p_device_label text, p_voucher_code text, p_modules jsonb)` -> `jsonb`
34. `pm_approve_disbursement(p_type text, p_id uuid, p_approver_id text, p_notes text)` -> `jsonb`
35. `pm_approve_disbursement(p_type text, p_id uuid, p_approver_id uuid, p_notes text)` -> `jsonb`
36. `pm_check_budget_burn(p_project_id uuid)` -> `jsonb`
37. `pm_close_roll_call(p_mission_id uuid, p_supervisor_id text, p_attendances jsonb)` -> `jsonb`
38. `pos_process_sale(p_branch_id uuid, p_receipt_number text, p_payment_method text, p_items jsonb, p_customer_id uuid, p_customer_name text, p_discount_amount numeric, p_notes text, p_device_id text)` -> `jsonb`
39. `redeem_license_voucher(p_account_id uuid, p_voucher_code text)` -> `jsonb`
40. `redeem_salon_package_or_gift_card(p_package_id uuid, p_gift_card_id uuid, p_amount_centimes bigint)` -> `jsonb`
41. `register_device(p_account_id uuid, p_branch_id uuid, p_hardware_id text, p_label text)` -> `jsonb`
42. `revoke_device(p_device_id uuid, p_account_id uuid)` -> `jsonb`
43. `salon_checkout_appointment(p_appointment_id uuid, p_payment_method text, p_device_id text)` -> `jsonb`
44. `set_staff_pin(p_staff_id uuid, p_new_pin text)` -> `jsonb`
45. `set_updated_at()` -> `trigger`
46. `trading_convert_commercial_doc(p_source_doc_id uuid, p_target_type text, p_new_doc_number text)` -> `jsonb`
47. `verify_license_key(p_lookup_key text, p_hardware_id text, p_label text)` -> `jsonb`
48. `verify_staff_pin(p_branch_id uuid, p_pin text)` -> `jsonb`
49. `verify_voucher_code(p_voucher_code text)` -> `jsonb`

---

## Tables

### Table: `account_subscriptions`

- **RLS Enabled**: `true`
- **Columns**: 12

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `plan_id` | `uuid` | NO | `—` |
| `status` | `text` | NO | `'trialing'::text` |
| `is_lifetime` | `boolean` | NO | `false` |
| `trial_ends_at` | `timestamp with time zone` | YES | `—` |
| `current_period_end` | `timestamp with time zone` | YES | `—` |
| `grace_ends_at` | `timestamp with time zone` | YES | `—` |
| `activated_by_voucher` | `uuid` | YES | `—` |
| `notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |

**Constraints**

- `account_subscriptions_account_id_key` (`u`): `UNIQUE (account_id)`
- `account_subscriptions_pkey` (`p`): `PRIMARY KEY (id)`
- `chk_status` (`c`): `CHECK ((status = ANY (ARRAY['trialing'::text, 'active'::text, 'grace_period'::text, 'expired'::text, 'suspended'::text])))`
- `fk_accsub_account` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `fk_accsub_plan` (`f`): `FOREIGN KEY (plan_id) REFERENCES subscription_plans(id) ON DELETE RESTRICT`
- `fk_accsub_voucher` (`f`): `FOREIGN KEY (activated_by_voucher) REFERENCES license_vouchers(id) ON DELETE SET NULL`

**RLS Policies**

- `account_subscriptions_self_read` (**SELECT**, roles: `authenticated`)
  - USING: `(account_id = ( SELECT get_auth_account_id() AS get_auth_account_id))`
- `accsub_owner_read` (**SELECT**, roles: `authenticated`)
  - USING: `(account_id = get_auth_account_id())`

**Triggers**

- `trg_account_subscriptions_audit`: `CREATE TRIGGER trg_account_subscriptions_audit AFTER INSERT OR DELETE OR UPDATE ON public.account_subscriptions FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_set_updated_at`: `CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.account_subscriptions FOR EACH ROW EXECUTE FUNCTION set_updated_at()`

---

### Table: `accounts`

- **RLS Enabled**: `true`
- **Columns**: 7

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `—` |
| `full_name` | `text` | NO | `—` |
| `email` | `text` | NO | `—` |
| `phone_number` | `text` | YES | `—` |
| `is_active` | `boolean` | NO | `true` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |

**Constraints**

- `accounts_email_key` (`u`): `UNIQUE (email)`
- `accounts_pkey` (`p`): `PRIMARY KEY (id)`
- `fk_accounts_auth_user` (`f`): `FOREIGN KEY (id) REFERENCES auth.users(id) ON DELETE CASCADE`

**RLS Policies**

- `accounts_owner_select` (**SELECT**, roles: `authenticated`)
  - USING: `(id = auth.uid())`
- `accounts_owner_update` (**UPDATE**, roles: `authenticated`)
  - USING: `(id = auth.uid())`
  - WITH CHECK: `(id = auth.uid())`
- `accounts_self_access` (**ALL**, roles: `authenticated`)
  - USING: `(id = ( SELECT get_auth_account_id() AS get_auth_account_id))`
  - WITH CHECK: `(id = ( SELECT auth.uid() AS uid))`

**Triggers**

- `trg_accounts_audit`: `CREATE TRIGGER trg_accounts_audit AFTER INSERT OR DELETE OR UPDATE ON public.accounts FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_set_updated_at`: `CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.accounts FOR EACH ROW EXECUTE FUNCTION set_updated_at()`

---

### Table: `agri_cold_storage`

- **RLS Enabled**: `true`
- **Columns**: 18

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `chamber_code` | `text` | NO | `—` |
| `name` | `text` | NO | `—` |
| `target_temp_c` | `numeric(5,2)` | NO | `4.0` |
| `current_temp_c` | `numeric(5,2)` | NO | `4.0` |
| `humidity_percent` | `numeric(5,2)` | NO | `85` |
| `capacity_tons` | `numeric(10,2)` | NO | `50` |
| `occupied_tons` | `numeric(10,2)` | NO | `0` |
| `stored_product` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `agri_cold_storage_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `agri_cold_storage_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `agri_cold_storage_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `agri_cold_storage_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `agri_cold_storage_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_agri_cold_storage_audit`: `CREATE TRIGGER trg_agri_cold_storage_audit AFTER INSERT OR DELETE OR UPDATE ON public.agri_cold_storage FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_agri_cold_storage_trace`: `CREATE TRIGGER trg_agri_cold_storage_trace BEFORE INSERT OR UPDATE ON public.agri_cold_storage FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `agri_crop_cycles`

- **RLS Enabled**: `true`
- **Columns**: 18

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `parcel_id` | `uuid` | NO | `—` |
| `parcel_name` | `text` | NO | `—` |
| `crop_name` | `text` | NO | `—` |
| `variety` | `text` | YES | `—` |
| `sowing_date` | `date` | NO | `CURRENT_DATE` |
| `expected_harvest_date` | `date` | YES | `—` |
| `stage` | `text` | NO | `'Sown'::text` |
| `estimated_yield_tons` | `numeric(12,2)` | NO | `0` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `agri_crop_cycles_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `agri_crop_cycles_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `agri_crop_cycles_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `agri_crop_cycles_parcel_id_fkey` (`f`): `FOREIGN KEY (parcel_id) REFERENCES agri_parcels(id) ON DELETE CASCADE`
- `agri_crop_cycles_pkey` (`p`): `PRIMARY KEY (id)`
- `agri_crop_cycles_stage_check` (`c`): `CHECK ((stage = ANY (ARRAY['Planned'::text, 'Sown'::text, 'Vegetative'::text, 'Flowering'::text, 'Harvesting'::text, 'Closed'::text])))`

**RLS Policies**

- `agri_crop_cycles_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_agri_crop_cycles_audit`: `CREATE TRIGGER trg_agri_crop_cycles_audit AFTER INSERT OR DELETE OR UPDATE ON public.agri_crop_cycles FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_agri_crop_cycles_trace`: `CREATE TRIGGER trg_agri_crop_cycles_trace BEFORE INSERT OR UPDATE ON public.agri_crop_cycles FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `agri_harvests`

- **RLS Enabled**: `true`
- **Columns**: 18

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `parcel_id` | `uuid` | NO | `—` |
| `crop_cycle_id` | `uuid` | YES | `—` |
| `crop_name` | `text` | NO | `—` |
| `harvest_date` | `date` | NO | `CURRENT_DATE` |
| `gross_weight_kg` | `numeric(12,2)` | NO | `0` |
| `net_weight_kg` | `numeric(12,2)` | NO | `0` |
| `grade` | `text` | NO | `'Extra'::text` |
| `weighbridge_ticket_number` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `agri_harvests_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `agri_harvests_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `agri_harvests_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `agri_harvests_crop_cycle_id_fkey` (`f`): `FOREIGN KEY (crop_cycle_id) REFERENCES agri_crop_cycles(id) ON DELETE SET NULL`
- `agri_harvests_parcel_id_fkey` (`f`): `FOREIGN KEY (parcel_id) REFERENCES agri_parcels(id) ON DELETE CASCADE`
- `agri_harvests_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `agri_harvests_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_agri_harvest_dar`: `CREATE TRIGGER trg_agri_harvest_dar BEFORE INSERT OR UPDATE ON public.agri_harvests FOR EACH ROW EXECUTE FUNCTION fn_agri_validate_harvest_dar()`
- `trg_agri_harvests_audit`: `CREATE TRIGGER trg_agri_harvests_audit AFTER INSERT OR DELETE OR UPDATE ON public.agri_harvests FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_agri_harvests_trace`: `CREATE TRIGGER trg_agri_harvests_trace BEFORE INSERT OR UPDATE ON public.agri_harvests FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `agri_livestock`

- **RLS Enabled**: `true`
- **Columns**: 18

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `ear_tag` | `text` | NO | `—` |
| `species` | `text` | NO | `'Bovin Laitier'::text` |
| `breed` | `text` | YES | `—` |
| `birth_date` | `date` | YES | `—` |
| `gender` | `text` | NO | `'Female'::text` |
| `weight_kg` | `numeric(8,2)` | NO | `0` |
| `health_status` | `text` | NO | `'Healthy'::text` |
| `antibiotic_withholding_until` | `date` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `agri_livestock_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `agri_livestock_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `agri_livestock_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `agri_livestock_health_status_check` (`c`): `CHECK ((health_status = ANY (ARRAY['Healthy'::text, 'UnderTreatment'::text, 'Quarantine'::text, 'Sold'::text])))`
- `agri_livestock_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `agri_livestock_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_agri_livestock_audit`: `CREATE TRIGGER trg_agri_livestock_audit AFTER INSERT OR DELETE OR UPDATE ON public.agri_livestock FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_agri_livestock_trace`: `CREATE TRIGGER trg_agri_livestock_trace BEFORE INSERT OR UPDATE ON public.agri_livestock FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `agri_milking_logs`

- **RLS Enabled**: `true`
- **Columns**: 19

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `animal_id` | `uuid` | YES | `—` |
| `lot_label` | `text` | NO | `—` |
| `milking_date` | `date` | NO | `CURRENT_DATE` |
| `session_period` | `text` | NO | `'Matin'::text` |
| `volume_liters` | `numeric(10,2)` | NO | `0` |
| `fat_rate_percent` | `numeric(4,2)` | YES | `—` |
| `is_tank_approved` | `boolean` | NO | `true` |
| `is_discarded` | `boolean` | NO | `false` |
| `onil_bordereau_ref` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `agri_milking_logs_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `agri_milking_logs_animal_id_fkey` (`f`): `FOREIGN KEY (animal_id) REFERENCES agri_livestock(id) ON DELETE SET NULL`
- `agri_milking_logs_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `agri_milking_logs_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `agri_milking_logs_pkey` (`p`): `PRIMARY KEY (id)`
- `agri_milking_logs_session_period_check` (`c`): `CHECK ((session_period = ANY (ARRAY['Matin'::text, 'Soir'::text])))`

**RLS Policies**

- `agri_milking_logs_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_agri_milking_logs_audit`: `CREATE TRIGGER trg_agri_milking_logs_audit AFTER INSERT OR DELETE OR UPDATE ON public.agri_milking_logs FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_agri_milking_logs_trace`: `CREATE TRIGGER trg_agri_milking_logs_trace BEFORE INSERT OR UPDATE ON public.agri_milking_logs FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`
- `trg_agri_milking_withholding`: `CREATE TRIGGER trg_agri_milking_withholding BEFORE INSERT OR UPDATE ON public.agri_milking_logs FOR EACH ROW EXECUTE FUNCTION fn_agri_validate_milking_withholding()`

---

### Table: `agri_parcels`

- **RLS Enabled**: `true`
- **Columns**: 16

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `parcel_code` | `text` | NO | `—` |
| `name` | `text` | NO | `—` |
| `surface_hectares` | `numeric(10,3)` | NO | `1` |
| `soil_type` | `text` | YES | `'Argilo-Limoneux'::text` |
| `irrigation_mode` | `text` | YES | `'Goutte-à-goutte'::text` |
| `status` | `text` | NO | `'Active'::text` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `agri_parcels_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `agri_parcels_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `agri_parcels_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `agri_parcels_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `agri_parcels_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_agri_parcels_audit`: `CREATE TRIGGER trg_agri_parcels_audit AFTER INSERT OR DELETE OR UPDATE ON public.agri_parcels FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_agri_parcels_trace`: `CREATE TRIGGER trg_agri_parcels_trace BEFORE INSERT OR UPDATE ON public.agri_parcels FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `agri_sales`

- **RLS Enabled**: `true`
- **Columns**: 20

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `sale_number` | `text` | NO | `—` |
| `buyer_name` | `text` | NO | `—` |
| `product_description` | `text` | NO | `—` |
| `quantity` | `numeric(12,2)` | NO | `0` |
| `unit` | `text` | NO | `'kg'::text` |
| `unit_price_dzd` | `numeric(12,2)` | NO | `0` |
| `total_amount_dzd` | `numeric(14,2)` | NO | `0` |
| `payment_status` | `text` | NO | `'Paid'::text` |
| `sale_date` | `date` | NO | `CURRENT_DATE` |
| `status` | `text` | NO | `'Paid'::text` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `agri_sales_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `agri_sales_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `agri_sales_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `agri_sales_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `agri_sales_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_agri_sales_audit`: `CREATE TRIGGER trg_agri_sales_audit AFTER INSERT OR DELETE OR UPDATE ON public.agri_sales FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_agri_sales_trace`: `CREATE TRIGGER trg_agri_sales_trace BEFORE INSERT OR UPDATE ON public.agri_sales FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `agri_staff`

- **RLS Enabled**: `true`
- **Columns**: 13

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `full_name` | `text` | NO | `—` |
| `role` | `text` | NO | `'Agronome'::text` |
| `is_active` | `boolean` | NO | `true` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `agri_staff_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `agri_staff_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `agri_staff_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `agri_staff_pkey` (`p`): `PRIMARY KEY (id)`
- `agri_staff_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `agri_staff_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_agri_staff_audit`: `CREATE TRIGGER trg_agri_staff_audit AFTER INSERT OR DELETE OR UPDATE ON public.agri_staff FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_agri_staff_trace`: `CREATE TRIGGER trg_agri_staff_trace BEFORE INSERT OR UPDATE ON public.agri_staff FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `agri_stock_items`

- **RLS Enabled**: `true`
- **Columns**: 15

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `name` | `text` | NO | `—` |
| `category` | `text` | NO | `'Engrais'::text` |
| `unit` | `text` | NO | `'kg'::text` |
| `stock_quantity` | `numeric(12,2)` | NO | `0` |
| `unit_cost_dzd` | `numeric(12,2)` | NO | `0` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `agri_stock_items_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `agri_stock_items_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `agri_stock_items_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `agri_stock_items_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `agri_stock_items_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_agri_stock_items_audit`: `CREATE TRIGGER trg_agri_stock_items_audit AFTER INSERT OR DELETE OR UPDATE ON public.agri_stock_items FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_agri_stock_items_trace`: `CREATE TRIGGER trg_agri_stock_items_trace BEFORE INSERT OR UPDATE ON public.agri_stock_items FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `agri_treatments`

- **RLS Enabled**: `true`
- **Columns**: 20

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `target_type` | `text` | NO | `—` |
| `parcel_id` | `uuid` | YES | `—` |
| `animal_id` | `uuid` | YES | `—` |
| `product_name` | `text` | NO | `—` |
| `active_ingredient` | `text` | YES | `—` |
| `dosage` | `text` | YES | `—` |
| `application_date` | `date` | NO | `CURRENT_DATE` |
| `dar_days` | `integer` | NO | `0` |
| `withholding_until_date` | `date` | YES | `—` |
| `notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `agri_treatments_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `agri_treatments_animal_id_fkey` (`f`): `FOREIGN KEY (animal_id) REFERENCES agri_livestock(id) ON DELETE SET NULL`
- `agri_treatments_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `agri_treatments_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `agri_treatments_parcel_id_fkey` (`f`): `FOREIGN KEY (parcel_id) REFERENCES agri_parcels(id) ON DELETE SET NULL`
- `agri_treatments_pkey` (`p`): `PRIMARY KEY (id)`
- `agri_treatments_target_type_check` (`c`): `CHECK ((target_type = ANY (ARRAY['crop'::text, 'livestock'::text])))`

**RLS Policies**

- `agri_treatments_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_agri_treatment_dar`: `CREATE TRIGGER trg_agri_treatment_dar BEFORE INSERT OR UPDATE ON public.agri_treatments FOR EACH ROW EXECUTE FUNCTION fn_agri_validate_treatment()`
- `trg_agri_treatments_audit`: `CREATE TRIGGER trg_agri_treatments_audit AFTER INSERT OR DELETE OR UPDATE ON public.agri_treatments FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_agri_treatments_trace`: `CREATE TRIGGER trg_agri_treatments_trace BEFORE INSERT OR UPDATE ON public.agri_treatments FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `appointments`

- **RLS Enabled**: `true`
- **Columns**: 17

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | YES | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `text` | YES | `—` |
| `created_by_staff_id` | `uuid` | YES | `—` |
| `client_name` | `text` | NO | `—` |
| `client_phone` | `text` | NO | `—` |
| `client_email` | `text` | YES | `—` |
| `service_name` | `text` | NO | `—` |
| `start_time` | `timestamp with time zone` | NO | `—` |
| `end_time` | `timestamp with time zone` | NO | `—` |
| `status` | `text` | NO | `'confirmed'::text` |
| `price` | `numeric` | NO | `0` |
| `notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |

**Constraints**

- `appointments_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `appointments_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `appointments_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `appointments_created_by_staff_id_fkey` (`f`): `FOREIGN KEY (created_by_staff_id) REFERENCES staff(id) ON DELETE SET NULL`
- `appointments_pkey` (`p`): `PRIMARY KEY (id)`

---

### Table: `branch_modules`

- **RLS Enabled**: `true`
- **Columns**: 5

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `branch_id` | `uuid` | NO | `—` |
| `module_id` | `uuid` | NO | `—` |
| `is_enabled` | `boolean` | NO | `true` |
| `enabled_at` | `timestamp with time zone` | NO | `now()` |

**Constraints**

- `branch_modules_pkey` (`p`): `PRIMARY KEY (id)`
- `fk_bm_branch` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `fk_bm_module` (`f`): `FOREIGN KEY (module_id) REFERENCES modules(id) ON DELETE CASCADE`
- `uq_bm_branch_module` (`u`): `UNIQUE (branch_id, module_id)`

**RLS Policies**

- `bm_tenant_all` (**ALL**, roles: `authenticated`)
  - USING: `(branch_id IN ( SELECT branches.id    FROM branches   WHERE (branches.account_id = get_auth_account_id())))`

---

### Table: `branches`

- **RLS Enabled**: `true`
- **Columns**: 12

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `name` | `text` | NO | `—` |
| `address` | `text` | YES | `—` |
| `phone` | `text` | YES | `—` |
| `is_active` | `boolean` | NO | `true` |
| `is_main_branch` | `boolean` | NO | `false` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `code` | `text` | YES | `—` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `branches_pkey` (`p`): `PRIMARY KEY (id)`
- `fk_branches_account` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `fk_branches_business` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`

**RLS Policies**

- `branches_admin_delete` (**DELETE**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND ( SELECT is_tenant_owner() AS is_tenant_owner))`
- `branches_admin_insert` (**INSERT**, roles: `authenticated`)
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND ( SELECT is_tenant_admin() AS is_tenant_admin))`
- `branches_admin_update` (**UPDATE**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND ( SELECT is_tenant_admin() AS is_tenant_admin))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND ( SELECT is_tenant_admin() AS is_tenant_admin))`
- `branches_tenant_read` (**SELECT**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND (is_active = true) AND (deleted_at IS NULL))`

**Triggers**

- `trg_branches_audit`: `CREATE TRIGGER trg_branches_audit AFTER INSERT OR DELETE OR UPDATE ON public.branches FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_set_updated_at`: `CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.branches FOR EACH ROW EXECUTE FUNCTION set_updated_at()`

---

### Table: `btp_boq_items`

- **RLS Enabled**: `true`
- **Columns**: 17

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `project_id` | `uuid` | NO | `—` |
| `lot_code` | `text` | NO | `—` |
| `designation` | `text` | NO | `—` |
| `unit` | `text` | NO | `'m3'::text` |
| `contract_qty` | `numeric(14,3)` | NO | `0` |
| `executed_qty` | `numeric(14,3)` | NO | `0` |
| `unit_price_dzd` | `numeric(14,2)` | NO | `0` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `btp_boq_items_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `btp_boq_items_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `btp_boq_items_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `btp_boq_items_pkey` (`p`): `PRIMARY KEY (id)`
- `btp_boq_items_project_id_fkey` (`f`): `FOREIGN KEY (project_id) REFERENCES btp_projects(id) ON DELETE CASCADE`

**RLS Policies**

- `btp_boq_items_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_btp_boq_items_audit`: `CREATE TRIGGER trg_btp_boq_items_audit AFTER INSERT OR DELETE OR UPDATE ON public.btp_boq_items FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_btp_boq_items_trace`: `CREATE TRIGGER trg_btp_boq_items_trace BEFORE INSERT OR UPDATE ON public.btp_boq_items FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `btp_cacobatph_dossiers`

- **RLS Enabled**: `true`
- **Columns**: 15

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `period_label` | `text` | NO | `—` |
| `workers_declared` | `integer` | NO | `0` |
| `total_taxable_payroll_dzd` | `numeric(14,2)` | NO | `0` |
| `contribution_due_dzd` | `numeric(14,2)` | NO | `0` |
| `status` | `text` | NO | `'Draft'::text` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `btp_cacobatph_dossiers_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `btp_cacobatph_dossiers_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `btp_cacobatph_dossiers_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `btp_cacobatph_dossiers_pkey` (`p`): `PRIMARY KEY (id)`
- `btp_cacobatph_dossiers_status_check` (`c`): `CHECK ((status = ANY (ARRAY['Draft'::text, 'Filed'::text, 'Paid'::text])))`

**RLS Policies**

- `btp_cacobatph_dossiers_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_btp_cacobatph_dossiers_audit`: `CREATE TRIGGER trg_btp_cacobatph_dossiers_audit AFTER INSERT OR DELETE OR UPDATE ON public.btp_cacobatph_dossiers FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_btp_cacobatph_dossiers_trace`: `CREATE TRIGGER trg_btp_cacobatph_dossiers_trace BEFORE INSERT OR UPDATE ON public.btp_cacobatph_dossiers FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `btp_daily_logs`

- **RLS Enabled**: `true`
- **Columns**: 16

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `project_id` | `uuid` | NO | `—` |
| `log_date` | `date` | NO | `CURRENT_DATE` |
| `weather` | `text` | YES | `'Ensoleillé'::text` |
| `workers_count` | `integer` | NO | `0` |
| `activities_summary` | `text` | NO | `—` |
| `incidents_noted` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `btp_daily_logs_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `btp_daily_logs_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `btp_daily_logs_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `btp_daily_logs_pkey` (`p`): `PRIMARY KEY (id)`
- `btp_daily_logs_project_id_fkey` (`f`): `FOREIGN KEY (project_id) REFERENCES btp_projects(id) ON DELETE CASCADE`

**RLS Policies**

- `btp_daily_logs_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_btp_daily_logs_audit`: `CREATE TRIGGER trg_btp_daily_logs_audit AFTER INSERT OR DELETE OR UPDATE ON public.btp_daily_logs FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_btp_daily_logs_trace`: `CREATE TRIGGER trg_btp_daily_logs_trace BEFORE INSERT OR UPDATE ON public.btp_daily_logs FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `btp_decomptes`

- **RLS Enabled**: `true`
- **Columns**: 20

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `project_id` | `uuid` | NO | `—` |
| `situation_number` | `integer` | NO | `1` |
| `period_label` | `text` | NO | `—` |
| `gross_cumulative_dzd` | `numeric(16,2)` | NO | `0` |
| `previous_cumulative_dzd` | `numeric(16,2)` | NO | `0` |
| `period_gross_dzd` | `numeric(16,2)` | NO | `0` |
| `retention_deducted_dzd` | `numeric(16,2)` | NO | `0` |
| `price_revision_dzd` | `numeric(16,2)` | NO | `0` |
| `net_payable_ttc_dzd` | `numeric(16,2)` | NO | `0` |
| `status` | `text` | NO | `'Draft'::text` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `btp_decomptes_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `btp_decomptes_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `btp_decomptes_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `btp_decomptes_pkey` (`p`): `PRIMARY KEY (id)`
- `btp_decomptes_project_id_fkey` (`f`): `FOREIGN KEY (project_id) REFERENCES btp_projects(id) ON DELETE CASCADE`
- `btp_decomptes_status_check` (`c`): `CHECK ((status = ANY (ARRAY['Draft'::text, 'Submitted'::text, 'Certified'::text, 'Paid'::text])))`

**RLS Policies**

- `btp_decomptes_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_btp_decomptes_audit`: `CREATE TRIGGER trg_btp_decomptes_audit AFTER INSERT OR DELETE OR UPDATE ON public.btp_decomptes FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_btp_decomptes_trace`: `CREATE TRIGGER trg_btp_decomptes_trace BEFORE INSERT OR UPDATE ON public.btp_decomptes FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `btp_equipment`

- **RLS Enabled**: `true`
- **Columns**: 16

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `asset_code` | `text` | NO | `—` |
| `name` | `text` | NO | `—` |
| `category` | `text` | NO | `'Engin'::text` |
| `assigned_project_id` | `uuid` | YES | `—` |
| `status` | `text` | NO | `'Available'::text` |
| `hourly_rate_dzd` | `numeric(12,2)` | NO | `0` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `btp_equipment_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `btp_equipment_assigned_project_id_fkey` (`f`): `FOREIGN KEY (assigned_project_id) REFERENCES btp_projects(id) ON DELETE SET NULL`
- `btp_equipment_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `btp_equipment_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `btp_equipment_pkey` (`p`): `PRIMARY KEY (id)`
- `btp_equipment_status_check` (`c`): `CHECK ((status = ANY (ARRAY['Available'::text, 'OnSite'::text, 'Maintenance'::text])))`

**RLS Policies**

- `btp_equipment_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_btp_equipment_audit`: `CREATE TRIGGER trg_btp_equipment_audit AFTER INSERT OR DELETE OR UPDATE ON public.btp_equipment FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_btp_equipment_trace`: `CREATE TRIGGER trg_btp_equipment_trace BEFORE INSERT OR UPDATE ON public.btp_equipment FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `btp_materials`

- **RLS Enabled**: `true`
- **Columns**: 15

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `project_id` | `uuid` | YES | `—` |
| `name` | `text` | NO | `—` |
| `unit` | `text` | NO | `'Tonne'::text` |
| `stock_quantity` | `numeric(14,3)` | NO | `0` |
| `unit_cost_dzd` | `numeric(12,2)` | NO | `0` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `btp_materials_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `btp_materials_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `btp_materials_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `btp_materials_pkey` (`p`): `PRIMARY KEY (id)`
- `btp_materials_project_id_fkey` (`f`): `FOREIGN KEY (project_id) REFERENCES btp_projects(id) ON DELETE SET NULL`

**RLS Policies**

- `btp_materials_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_btp_materials_audit`: `CREATE TRIGGER trg_btp_materials_audit AFTER INSERT OR DELETE OR UPDATE ON public.btp_materials FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_btp_materials_trace`: `CREATE TRIGGER trg_btp_materials_trace BEFORE INSERT OR UPDATE ON public.btp_materials FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `btp_projects`

- **RLS Enabled**: `true`
- **Columns**: 22

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `project_code` | `text` | NO | `—` |
| `title` | `text` | NO | `—` |
| `client_name` | `text` | NO | `—` |
| `wilaya` | `text` | YES | `—` |
| `location` | `text` | YES | `—` |
| `contract_amount_ht_dzd` | `numeric(16,2)` | NO | `0` |
| `retention_guarantee_percent` | `numeric(5,2)` | NO | `5` |
| `advance_forfaitaire_percent` | `numeric(5,2)` | NO | `15` |
| `progress_percent` | `numeric(5,2)` | NO | `0` |
| `start_date` | `date` | YES | `—` |
| `expected_end_date` | `date` | YES | `—` |
| `status` | `text` | NO | `'Active'::text` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `btp_projects_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `btp_projects_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `btp_projects_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `btp_projects_pkey` (`p`): `PRIMARY KEY (id)`
- `btp_projects_status_check` (`c`): `CHECK ((status = ANY (ARRAY['Tendering'::text, 'Active'::text, 'Suspended'::text, 'ProvisionalReception'::text, 'FinalReception'::text])))`

**RLS Policies**

- `btp_projects_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_btp_projects_audit`: `CREATE TRIGGER trg_btp_projects_audit AFTER INSERT OR DELETE OR UPDATE ON public.btp_projects FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_btp_projects_trace`: `CREATE TRIGGER trg_btp_projects_trace BEFORE INSERT OR UPDATE ON public.btp_projects FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `btp_safety_incidents`

- **RLS Enabled**: `true`
- **Columns**: 15

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `project_id` | `uuid` | NO | `—` |
| `incident_date` | `date` | NO | `CURRENT_DATE` |
| `severity` | `text` | NO | `'Minor'::text` |
| `description` | `text` | NO | `—` |
| `corrective_action` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `btp_safety_incidents_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `btp_safety_incidents_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `btp_safety_incidents_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `btp_safety_incidents_pkey` (`p`): `PRIMARY KEY (id)`
- `btp_safety_incidents_project_id_fkey` (`f`): `FOREIGN KEY (project_id) REFERENCES btp_projects(id) ON DELETE CASCADE`
- `btp_safety_incidents_severity_check` (`c`): `CHECK ((severity = ANY (ARRAY['NearMiss'::text, 'Minor'::text, 'Major'::text, 'Critical'::text])))`

**RLS Policies**

- `btp_safety_incidents_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_btp_safety_incidents_audit`: `CREATE TRIGGER trg_btp_safety_incidents_audit AFTER INSERT OR DELETE OR UPDATE ON public.btp_safety_incidents FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_btp_safety_incidents_trace`: `CREATE TRIGGER trg_btp_safety_incidents_trace BEFORE INSERT OR UPDATE ON public.btp_safety_incidents FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `btp_staff`

- **RLS Enabled**: `true`
- **Columns**: 15

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `full_name` | `text` | NO | `—` |
| `role` | `text` | NO | `'Chef de Chantier'::text` |
| `qualification_level` | `text` | YES | `—` |
| `daily_rate_dzd` | `numeric(12,2)` | NO | `4000` |
| `is_active` | `boolean` | NO | `true` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `btp_staff_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `btp_staff_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `btp_staff_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `btp_staff_pkey` (`p`): `PRIMARY KEY (id)`
- `btp_staff_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `btp_staff_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_btp_staff_audit`: `CREATE TRIGGER trg_btp_staff_audit AFTER INSERT OR DELETE OR UPDATE ON public.btp_staff FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_btp_staff_trace`: `CREATE TRIGGER trg_btp_staff_trace BEFORE INSERT OR UPDATE ON public.btp_staff FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `btp_subcontract_claims`

- **RLS Enabled**: `true`
- **Columns**: 15

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `project_id` | `uuid` | NO | `—` |
| `subcontractor_id` | `uuid` | NO | `—` |
| `claim_number` | `text` | NO | `—` |
| `amount_dzd` | `numeric(14,2)` | NO | `0` |
| `status` | `text` | NO | `'Submitted'::text` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `btp_subcontract_claims_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `btp_subcontract_claims_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `btp_subcontract_claims_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `btp_subcontract_claims_pkey` (`p`): `PRIMARY KEY (id)`
- `btp_subcontract_claims_project_id_fkey` (`f`): `FOREIGN KEY (project_id) REFERENCES btp_projects(id) ON DELETE CASCADE`
- `btp_subcontract_claims_status_check` (`c`): `CHECK ((status = ANY (ARRAY['Submitted'::text, 'Verified'::text, 'Paid'::text])))`
- `btp_subcontract_claims_subcontractor_id_fkey` (`f`): `FOREIGN KEY (subcontractor_id) REFERENCES btp_subcontractors(id) ON DELETE CASCADE`

**RLS Policies**

- `btp_subcontract_claims_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_btp_subcontract_claims_audit`: `CREATE TRIGGER trg_btp_subcontract_claims_audit AFTER INSERT OR DELETE OR UPDATE ON public.btp_subcontract_claims FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_btp_subcontract_claims_trace`: `CREATE TRIGGER trg_btp_subcontract_claims_trace BEFORE INSERT OR UPDATE ON public.btp_subcontract_claims FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `btp_subcontractors`

- **RLS Enabled**: `true`
- **Columns**: 15

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `company_name` | `text` | NO | `—` |
| `specialty` | `text` | NO | `—` |
| `phone` | `text` | YES | `—` |
| `nif` | `text` | YES | `—` |
| `rc_number` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `btp_subcontractors_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `btp_subcontractors_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `btp_subcontractors_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `btp_subcontractors_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `btp_subcontractors_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_btp_subcontractors_audit`: `CREATE TRIGGER trg_btp_subcontractors_audit AFTER INSERT OR DELETE OR UPDATE ON public.btp_subcontractors FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_btp_subcontractors_trace`: `CREATE TRIGGER trg_btp_subcontractors_trace BEFORE INSERT OR UPDATE ON public.btp_subcontractors FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `businesses`

- **RLS Enabled**: `true`
- **Columns**: 12

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `name` | `text` | NO | `—` |
| `display_name` | `text` | YES | `—` |
| `address` | `text` | YES | `—` |
| `phone` | `text` | YES | `—` |
| `logo_url` | `text` | YES | `—` |
| `is_active` | `boolean` | NO | `true` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `category` | `text` | NO | `'pos_inventory'::text` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `businesses_category_check` (`c`): `CHECK ((category = ANY (ARRAY['membership_session'::text, 'appointment_service'::text, 'pos_inventory'::text, 'project_milestone'::text, 'rental_booking'::text, 'education_cohort'::text, 'freelance_solo'::text, 'trading_commercial'::text, 'medical_clinic'::text, 'auto_garage'::text, 'real_estate'::text, 'manufacturing_production'::text, 'legal_accounting'::text, 'logistics_delivery'::text, 'construction_contractor'::text, 'agriculture_farming'::text])))`
- `businesses_pkey` (`p`): `PRIMARY KEY (id)`
- `fk_businesses_account` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`

**RLS Policies**

- `businesses_owner_delete` (**DELETE**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND ( SELECT is_tenant_owner() AS is_tenant_owner))`
- `businesses_owner_insert` (**INSERT**, roles: `authenticated`)
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND ( SELECT is_tenant_owner() AS is_tenant_owner))`
- `businesses_owner_update` (**UPDATE**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND ( SELECT is_tenant_owner() AS is_tenant_owner))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND ( SELECT is_tenant_owner() AS is_tenant_owner))`
- `businesses_tenant_read` (**SELECT**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND (is_active = true) AND (deleted_at IS NULL))`

**Triggers**

- `trg_businesses_audit`: `CREATE TRIGGER trg_businesses_audit AFTER INSERT OR DELETE OR UPDATE ON public.businesses FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_set_updated_at`: `CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.businesses FOR EACH ROW EXECUTE FUNCTION set_updated_at()`

---

### Table: `daily_history_summaries`

- **RLS Enabled**: `true`
- **Columns**: 18

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | YES | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `summary_date` | `date` | NO | `—` |
| `total_revenue` | `numeric(12,2)` | NO | `0.00` |
| `check_in_count` | `integer` | NO | `0` |
| `sales_count` | `integer` | NO | `0` |
| `events_json` | `text` | YES | `'[]'::text` |
| `last_updated_at` | `timestamp with time zone` | NO | `now()` |
| `facility_id` | `uuid` | YES | `branch_id` |
| `tenant_id` | `uuid` | YES | `account_id` |
| `cash_revenue` | `numeric(12,2)` | NO | `0.00` |
| `card_revenue` | `numeric(12,2)` | NO | `0.00` |
| `total_checkins` | `integer` | NO | `0` |
| `new_members` | `integer` | NO | `0` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |

**Constraints**

- `daily_history_summaries_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `daily_history_summaries_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `daily_history_summaries_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `daily_history_summaries_pkey` (`p`): `PRIMARY KEY (id)`
- `uq_daily_history_branch_date` (`u`): `UNIQUE (branch_id, summary_date)`

**RLS Policies**

- `Tenant isolation for daily_history_summaries` (**ALL**, roles: `public`)
  - USING: `(account_id = get_auth_account_id())`
  - WITH CHECK: `(account_id = get_auth_account_id())`

**Triggers**

- `trg_history_resolve_hierarchy`: `CREATE TRIGGER trg_history_resolve_hierarchy BEFORE INSERT OR UPDATE ON public.daily_history_summaries FOR EACH ROW EXECUTE FUNCTION fn_sync_resolve_branch_hierarchy()`

---

### Table: `dashboard_snapshots`

- **RLS Enabled**: `true`
- **Columns**: 18

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | YES | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `snapshot_data` | `jsonb` | NO | `'{}'::jsonb` |
| `last_updated_at` | `timestamp with time zone` | NO | `now()` |
| `facility_id` | `uuid` | YES | `branch_id` |
| `tenant_id` | `uuid` | YES | `account_id` |
| `snapshot_date` | `timestamp with time zone` | NO | `now()` |
| `total_members` | `integer` | NO | `0` |
| `active_members` | `integer` | NO | `0` |
| `expired_members` | `integer` | NO | `0` |
| `today_checkins` | `integer` | NO | `0` |
| `today_sales` | `numeric(12,2)` | NO | `0.00` |
| `month_to_date_sales` | `numeric(12,2)` | NO | `0.00` |
| `active_plans_breakdown` | `jsonb` | YES | `'{}'::jsonb` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |

**Constraints**

- `dashboard_snapshots_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `dashboard_snapshots_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `dashboard_snapshots_branch_id_key` (`u`): `UNIQUE (branch_id)`
- `dashboard_snapshots_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `dashboard_snapshots_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `Tenant isolation for dashboard_snapshots` (**ALL**, roles: `public`)
  - USING: `(account_id = get_auth_account_id())`
  - WITH CHECK: `(account_id = get_auth_account_id())`

**Triggers**

- `trg_dashboard_resolve_hierarchy`: `CREATE TRIGGER trg_dashboard_resolve_hierarchy BEFORE INSERT OR UPDATE ON public.dashboard_snapshots FOR EACH ROW EXECUTE FUNCTION fn_sync_resolve_branch_hierarchy()`

---

### Table: `devices`

- **RLS Enabled**: `true`
- **Columns**: 15

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | YES | `—` |
| `hardware_id` | `text` | NO | `—` |
| `label` | `text` | NO | `'Main PC'::text` |
| `is_active` | `boolean` | NO | `true` |
| `last_seen_at` | `timestamp with time zone` | YES | `—` |
| `registered_at` | `timestamp with time zone` | NO | `now()` |
| `business_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `revoked_at` | `timestamp with time zone` | YES | `—` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |

**Constraints**

- `devices_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `devices_hardware_id_key` (`u`): `UNIQUE (hardware_id)`
- `devices_pkey` (`p`): `PRIMARY KEY (id)`
- `fk_devices_account` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `fk_devices_branch` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL`

**RLS Policies**

- `devices_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_devices_audit`: `CREATE TRIGGER trg_devices_audit AFTER INSERT OR DELETE OR UPDATE ON public.devices FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`

---

### Table: `edu_admissions`

- **RLS Enabled**: `true`
- **Columns**: 20

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `student_name` | `text` | NO | `—` |
| `email` | `text` | YES | `—` |
| `phone` | `text` | NO | `—` |
| `desired_course_id` | `uuid` | YES | `—` |
| `desired_course_title` | `text` | NO | `—` |
| `stage` | `character varying(30)` | NO | `'Inquiry'::character varying` |
| `guardian_name` | `text` | YES | `—` |
| `placement_score` | `text` | YES | `—` |
| `source` | `text` | YES | `—` |
| `notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `timezone('utc'::text, now())` |
| `updated_at` | `timestamp with time zone` | NO | `timezone('utc'::text, now())` |
| `business_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `edu_admissions_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `edu_admissions_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `edu_admissions_desired_course_id_fkey` (`f`): `FOREIGN KEY (desired_course_id) REFERENCES edu_courses(id) ON DELETE SET NULL`
- `edu_admissions_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `edu_admissions_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_edu_admissions_audit`: `CREATE TRIGGER trg_edu_admissions_audit AFTER INSERT OR DELETE OR UPDATE ON public.edu_admissions FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_edu_admissions_trace`: `CREATE TRIGGER trg_edu_admissions_trace BEFORE INSERT OR UPDATE ON public.edu_admissions FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `edu_attendance`

- **RLS Enabled**: `true`
- **Columns**: 18

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `session_id` | `uuid` | NO | `—` |
| `cohort_id` | `uuid` | NO | `—` |
| `student_id` | `uuid` | NO | `—` |
| `student_name` | `text` | NO | `—` |
| `status` | `character varying(30)` | NO | `'Present'::character varying` |
| `minutes_late` | `integer` | YES | `0` |
| `excuse_note` | `text` | YES | `—` |
| `recorded_at` | `timestamp with time zone` | NO | `timezone('utc'::text, now())` |
| `business_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `edu_attendance_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `edu_attendance_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `edu_attendance_cohort_id_fkey` (`f`): `FOREIGN KEY (cohort_id) REFERENCES edu_cohorts(id) ON DELETE CASCADE`
- `edu_attendance_pkey` (`p`): `PRIMARY KEY (id)`
- `edu_attendance_session_id_fkey` (`f`): `FOREIGN KEY (session_id) REFERENCES edu_sessions(id) ON DELETE CASCADE`
- `edu_attendance_student_id_fkey` (`f`): `FOREIGN KEY (student_id) REFERENCES edu_students(id) ON DELETE CASCADE`

**RLS Policies**

- `edu_attendance_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_edu_attendance_audit`: `CREATE TRIGGER trg_edu_attendance_audit AFTER INSERT OR DELETE OR UPDATE ON public.edu_attendance FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_edu_attendance_trace`: `CREATE TRIGGER trg_edu_attendance_trace BEFORE INSERT OR UPDATE ON public.edu_attendance FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `edu_certificates`

- **RLS Enabled**: `true`
- **Columns**: 21

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `certificate_number` | `character varying(100)` | NO | `—` |
| `student_id` | `uuid` | NO | `—` |
| `student_name` | `text` | NO | `—` |
| `cohort_id` | `uuid` | NO | `—` |
| `course_title` | `text` | NO | `—` |
| `issue_date` | `date` | NO | `—` |
| `average_grade_score` | `numeric(5,2)` | YES | `—` |
| `honors` | `text` | YES | `—` |
| `signatory_name` | `text` | NO | `—` |
| `signatory_title` | `text` | NO | `—` |
| `verification_hash` | `text` | NO | `—` |
| `created_at` | `timestamp with time zone` | NO | `timezone('utc'::text, now())` |
| `business_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `edu_certificates_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `edu_certificates_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `edu_certificates_certificate_number_key` (`u`): `UNIQUE (certificate_number)`
- `edu_certificates_cohort_id_fkey` (`f`): `FOREIGN KEY (cohort_id) REFERENCES edu_cohorts(id) ON DELETE CASCADE`
- `edu_certificates_pkey` (`p`): `PRIMARY KEY (id)`
- `edu_certificates_student_id_fkey` (`f`): `FOREIGN KEY (student_id) REFERENCES edu_students(id) ON DELETE CASCADE`

**RLS Policies**

- `edu_certificates_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_edu_certificates_audit`: `CREATE TRIGGER trg_edu_certificates_audit AFTER INSERT OR DELETE OR UPDATE ON public.edu_certificates FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_edu_certificates_trace`: `CREATE TRIGGER trg_edu_certificates_trace BEFORE INSERT OR UPDATE ON public.edu_certificates FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `edu_classrooms`

- **RLS Enabled**: `true`
- **Columns**: 15

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `name` | `text` | NO | `—` |
| `capacity` | `integer` | NO | `20` |
| `has_projector` | `boolean` | NO | `false` |
| `has_computers` | `boolean` | NO | `false` |
| `color_hex` | `character varying(20)` | YES | `'#C4785A'::character varying` |
| `created_at` | `timestamp with time zone` | NO | `timezone('utc'::text, now())` |
| `business_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `edu_classrooms_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `edu_classrooms_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `edu_classrooms_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `edu_classrooms_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_edu_classrooms_audit`: `CREATE TRIGGER trg_edu_classrooms_audit AFTER INSERT OR DELETE OR UPDATE ON public.edu_classrooms FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_edu_classrooms_trace`: `CREATE TRIGGER trg_edu_classrooms_trace BEFORE INSERT OR UPDATE ON public.edu_classrooms FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `edu_cohorts`

- **RLS Enabled**: `true`
- **Columns**: 28

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `course_id` | `uuid` | YES | `—` |
| `course_title` | `text` | NO | `—` |
| `instructor_id` | `uuid` | YES | `—` |
| `instructor_name` | `text` | NO | `—` |
| `classroom_id` | `uuid` | YES | `—` |
| `classroom_name` | `text` | YES | `—` |
| `name` | `text` | NO | `—` |
| `cohort_code` | `text` | YES | `—` |
| `start_date` | `date` | NO | `—` |
| `end_date` | `date` | NO | `—` |
| `max_students` | `integer` | NO | `20` |
| `enrolled_count` | `integer` | NO | `0` |
| `tuition_fee` | `numeric(12,2)` | NO | `0.00` |
| `currency` | `character varying(10)` | NO | `'DZD'::character varying` |
| `schedule_summary` | `text` | YES | `—` |
| `status` | `character varying(30)` | NO | `'Enrolling'::character varying` |
| `syllabus_milestones` | `jsonb` | NO | `'[]'::jsonb` |
| `created_at` | `timestamp with time zone` | NO | `timezone('utc'::text, now())` |
| `updated_at` | `timestamp with time zone` | NO | `timezone('utc'::text, now())` |
| `business_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |
| `code` | `text` | NO | `''::text` |

**Constraints**

- `edu_cohorts_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `edu_cohorts_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `edu_cohorts_classroom_id_fkey` (`f`): `FOREIGN KEY (classroom_id) REFERENCES edu_classrooms(id) ON DELETE SET NULL`
- `edu_cohorts_course_id_fkey` (`f`): `FOREIGN KEY (course_id) REFERENCES edu_courses(id) ON DELETE SET NULL`
- `edu_cohorts_instructor_id_fkey` (`f`): `FOREIGN KEY (instructor_id) REFERENCES staff(id) ON DELETE SET NULL`
- `edu_cohorts_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `edu_cohorts_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_edu_cohorts_audit`: `CREATE TRIGGER trg_edu_cohorts_audit AFTER INSERT OR DELETE OR UPDATE ON public.edu_cohorts FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_edu_cohorts_trace`: `CREATE TRIGGER trg_edu_cohorts_trace BEFORE INSERT OR UPDATE ON public.edu_cohorts FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `edu_courses`

- **RLS Enabled**: `true`
- **Columns**: 18

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `title` | `text` | NO | `—` |
| `code` | `text` | NO | `—` |
| `category` | `text` | NO | `'Academic'::text` |
| `description` | `text` | YES | `—` |
| `duration_weeks` | `integer` | NO | `12` |
| `total_hours` | `integer` | NO | `48` |
| `default_price` | `numeric(12,2)` | NO | `0.00` |
| `currency` | `character varying(10)` | NO | `'DZD'::character varying` |
| `created_at` | `timestamp with time zone` | NO | `timezone('utc'::text, now())` |
| `updated_at` | `timestamp with time zone` | NO | `timezone('utc'::text, now())` |
| `business_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `edu_courses_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `edu_courses_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `edu_courses_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `edu_courses_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_edu_courses_audit`: `CREATE TRIGGER trg_edu_courses_audit AFTER INSERT OR DELETE OR UPDATE ON public.edu_courses FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_edu_courses_trace`: `CREATE TRIGGER trg_edu_courses_trace BEFORE INSERT OR UPDATE ON public.edu_courses FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `edu_enrollments`

- **RLS Enabled**: `true`
- **Columns**: 24

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `student_id` | `uuid` | NO | `—` |
| `student_name` | `text` | NO | `—` |
| `cohort_id` | `uuid` | NO | `—` |
| `cohort_name` | `text` | NO | `—` |
| `enrolled_at` | `timestamp with time zone` | NO | `timezone('utc'::text, now())` |
| `agreed_tuition` | `numeric(12,2)` | NO | `0.00` |
| `discount_amount` | `numeric(12,2)` | NO | `0.00` |
| `discount_reason` | `text` | YES | `—` |
| `paid_amount` | `numeric(12,2)` | NO | `0.00` |
| `balance_due` | `numeric(12,2)` | NO | `0.00` |
| `currency` | `character varying(10)` | NO | `'DZD'::character varying` |
| `payment_status` | `character varying(30)` | NO | `'Pending'::character varying` |
| `status` | `character varying(30)` | NO | `'Active'::character varying` |
| `installments` | `jsonb` | NO | `'[]'::jsonb` |
| `created_at` | `timestamp with time zone` | NO | `timezone('utc'::text, now())` |
| `updated_at` | `timestamp with time zone` | NO | `timezone('utc'::text, now())` |
| `business_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `edu_enrollments_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `edu_enrollments_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `edu_enrollments_cohort_id_fkey` (`f`): `FOREIGN KEY (cohort_id) REFERENCES edu_cohorts(id) ON DELETE CASCADE`
- `edu_enrollments_pkey` (`p`): `PRIMARY KEY (id)`
- `edu_enrollments_student_id_fkey` (`f`): `FOREIGN KEY (student_id) REFERENCES edu_students(id) ON DELETE CASCADE`

**RLS Policies**

- `edu_enrollments_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_edu_enrollments_audit`: `CREATE TRIGGER trg_edu_enrollments_audit AFTER INSERT OR DELETE OR UPDATE ON public.edu_enrollments FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_edu_enrollments_trace`: `CREATE TRIGGER trg_edu_enrollments_trace BEFORE INSERT OR UPDATE ON public.edu_enrollments FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `edu_grades`

- **RLS Enabled**: `true`
- **Columns**: 19

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `cohort_id` | `uuid` | NO | `—` |
| `student_id` | `uuid` | NO | `—` |
| `student_name` | `text` | NO | `—` |
| `assessment_title` | `text` | NO | `—` |
| `score` | `numeric(5,2)` | NO | `—` |
| `max_score` | `numeric(5,2)` | NO | `20.00` |
| `weight_percent` | `numeric(5,2)` | NO | `100.00` |
| `teacher_remarks` | `text` | YES | `—` |
| `graded_at` | `timestamp with time zone` | NO | `timezone('utc'::text, now())` |
| `business_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `edu_grades_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `edu_grades_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `edu_grades_cohort_id_fkey` (`f`): `FOREIGN KEY (cohort_id) REFERENCES edu_cohorts(id) ON DELETE CASCADE`
- `edu_grades_pkey` (`p`): `PRIMARY KEY (id)`
- `edu_grades_student_id_fkey` (`f`): `FOREIGN KEY (student_id) REFERENCES edu_students(id) ON DELETE CASCADE`

**RLS Policies**

- `edu_grades_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_edu_grades_audit`: `CREATE TRIGGER trg_edu_grades_audit AFTER INSERT OR DELETE OR UPDATE ON public.edu_grades FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_edu_grades_trace`: `CREATE TRIGGER trg_edu_grades_trace BEFORE INSERT OR UPDATE ON public.edu_grades FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `edu_sessions`

- **RLS Enabled**: `true`
- **Columns**: 21

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `cohort_id` | `uuid` | NO | `—` |
| `cohort_name` | `text` | NO | `—` |
| `classroom_id` | `uuid` | YES | `—` |
| `classroom_name` | `text` | YES | `—` |
| `instructor_id` | `uuid` | YES | `—` |
| `instructor_name` | `text` | NO | `—` |
| `date` | `date` | NO | `—` |
| `start_time` | `time without time zone` | NO | `—` |
| `end_time` | `time without time zone` | NO | `—` |
| `topic` | `text` | YES | `—` |
| `status` | `character varying(30)` | NO | `'Scheduled'::character varying` |
| `created_at` | `timestamp with time zone` | NO | `timezone('utc'::text, now())` |
| `business_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `edu_sessions_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `edu_sessions_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `edu_sessions_classroom_id_fkey` (`f`): `FOREIGN KEY (classroom_id) REFERENCES edu_classrooms(id) ON DELETE SET NULL`
- `edu_sessions_cohort_id_fkey` (`f`): `FOREIGN KEY (cohort_id) REFERENCES edu_cohorts(id) ON DELETE CASCADE`
- `edu_sessions_instructor_id_fkey` (`f`): `FOREIGN KEY (instructor_id) REFERENCES staff(id) ON DELETE SET NULL`
- `edu_sessions_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `edu_sessions_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_edu_sessions_audit`: `CREATE TRIGGER trg_edu_sessions_audit AFTER INSERT OR DELETE OR UPDATE ON public.edu_sessions FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_edu_sessions_trace`: `CREATE TRIGGER trg_edu_sessions_trace BEFORE INSERT OR UPDATE ON public.edu_sessions FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `edu_staff`

- **RLS Enabled**: `true`
- **Columns**: 15

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `full_name` | `text` | NO | `—` |
| `academic_role` | `text` | NO | `'Instructor'::text` |
| `specialty` | `text` | YES | `—` |
| `hourly_rate_dzd` | `numeric(12,2)` | NO | `0` |
| `is_active` | `boolean` | NO | `true` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `edu_staff_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `edu_staff_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `edu_staff_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `edu_staff_pkey` (`p`): `PRIMARY KEY (id)`
- `edu_staff_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `edu_staff_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_edu_staff_audit`: `CREATE TRIGGER trg_edu_staff_audit AFTER INSERT OR DELETE OR UPDATE ON public.edu_staff FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_edu_staff_trace`: `CREATE TRIGGER trg_edu_staff_trace BEFORE INSERT OR UPDATE ON public.edu_staff FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `edu_students`

- **RLS Enabled**: `true`
- **Columns**: 22

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `full_name` | `text` | NO | `—` |
| `email` | `text` | YES | `—` |
| `phone` | `text` | NO | `—` |
| `guardian_name` | `text` | YES | `—` |
| `guardian_phone` | `text` | YES | `—` |
| `guardian_relation` | `character varying(50)` | YES | `—` |
| `birth_date` | `date` | YES | `—` |
| `rfid_badge_code` | `text` | YES | `—` |
| `school_grade` | `text` | YES | `—` |
| `status` | `character varying(30)` | NO | `'Active'::character varying` |
| `attendance_rate_percent` | `numeric(5,2)` | YES | `100.00` |
| `notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `timezone('utc'::text, now())` |
| `updated_at` | `timestamp with time zone` | NO | `timezone('utc'::text, now())` |
| `business_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `edu_students_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `edu_students_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `edu_students_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `edu_students_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_edu_students_audit`: `CREATE TRIGGER trg_edu_students_audit AFTER INSERT OR DELETE OR UPDATE ON public.edu_students FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_edu_students_trace`: `CREATE TRIGGER trg_edu_students_trace BEFORE INSERT OR UPDATE ON public.edu_students FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `freelance_active_timers`

- **RLS Enabled**: `true`
- **Columns**: 17

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `project_id` | `uuid` | YES | `—` |
| `deliverable_id` | `uuid` | YES | `—` |
| `task_description` | `text` | YES | `—` |
| `started_at` | `timestamp with time zone` | NO | `now()` |
| `accumulated_seconds` | `integer` | NO | `0` |
| `is_running` | `boolean` | NO | `true` |
| `is_paused` | `boolean` | NO | `false` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `freelance_active_timers_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `freelance_active_timers_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `freelance_active_timers_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `freelance_active_timers_deliverable_id_fkey` (`f`): `FOREIGN KEY (deliverable_id) REFERENCES freelance_deliverables(id) ON DELETE SET NULL`
- `freelance_active_timers_pkey` (`p`): `PRIMARY KEY (id)`
- `freelance_active_timers_project_id_fkey` (`f`): `FOREIGN KEY (project_id) REFERENCES freelance_projects(id) ON DELETE SET NULL`

**RLS Policies**

- `freelance_active_timers_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_freelance_active_timers_audit`: `CREATE TRIGGER trg_freelance_active_timers_audit AFTER INSERT OR DELETE OR UPDATE ON public.freelance_active_timers FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_freelance_active_timers_trace`: `CREATE TRIGGER trg_freelance_active_timers_trace BEFORE INSERT OR UPDATE ON public.freelance_active_timers FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `freelance_clients`

- **RLS Enabled**: `true`
- **Columns**: 22

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `name` | `text` | NO | `—` |
| `company` | `text` | YES | `—` |
| `email` | `text` | NO | `—` |
| `phone` | `text` | YES | `—` |
| `country` | `text` | YES | `—` |
| `currency` | `text` | NO | `'USD'::text` |
| `hourly_rate` | `numeric` | NO | `0` |
| `status` | `text` | NO | `'Active'::text` |
| `monthly_retainer_hours` | `numeric` | YES | `—` |
| `monthly_retainer_amount` | `numeric` | YES | `—` |
| `lifetime_billed` | `numeric` | NO | `0` |
| `notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `business_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `freelance_clients_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `freelance_clients_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `freelance_clients_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `freelance_clients_pkey` (`p`): `PRIMARY KEY (id)`
- `freelance_clients_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `freelance_clients_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_freelance_clients_audit`: `CREATE TRIGGER trg_freelance_clients_audit AFTER INSERT OR DELETE OR UPDATE ON public.freelance_clients FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_freelance_clients_trace`: `CREATE TRIGGER trg_freelance_clients_trace BEFORE INSERT OR UPDATE ON public.freelance_clients FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `freelance_deliverables`

- **RLS Enabled**: `true`
- **Columns**: 18

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `project_id` | `uuid` | NO | `—` |
| `title` | `text` | NO | `—` |
| `description` | `text` | YES | `—` |
| `stage` | `text` | NO | `'Backlog'::text` |
| `estimated_hours` | `numeric(8,2)` | NO | `0` |
| `logged_hours` | `numeric(8,2)` | NO | `0` |
| `due_date` | `date` | YES | `—` |
| `completed_at` | `timestamp with time zone` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `freelance_deliverables_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `freelance_deliverables_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `freelance_deliverables_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `freelance_deliverables_pkey` (`p`): `PRIMARY KEY (id)`
- `freelance_deliverables_project_id_fkey` (`f`): `FOREIGN KEY (project_id) REFERENCES freelance_projects(id) ON DELETE CASCADE`

**RLS Policies**

- `freelance_deliverables_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_freelance_deliverables_audit`: `CREATE TRIGGER trg_freelance_deliverables_audit AFTER INSERT OR DELETE OR UPDATE ON public.freelance_deliverables FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_freelance_deliverables_trace`: `CREATE TRIGGER trg_freelance_deliverables_trace BEFORE INSERT OR UPDATE ON public.freelance_deliverables FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `freelance_expenses`

- **RLS Enabled**: `true`
- **Columns**: 17

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | YES | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `description` | `text` | NO | `—` |
| `amount` | `numeric` | NO | `0` |
| `currency` | `text` | NO | `'DZD'::text` |
| `category` | `text` | NO | `'general'::text` |
| `expense_date` | `date` | NO | `CURRENT_DATE` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `vendor` | `text` | YES | `—` |
| `is_tax_deductible` | `boolean` | NO | `true` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `freelance_expenses_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `freelance_expenses_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `freelance_expenses_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `freelance_expenses_pkey` (`p`): `PRIMARY KEY (id)`
- `freelance_expenses_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `freelance_expenses_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_freelance_expenses_audit`: `CREATE TRIGGER trg_freelance_expenses_audit AFTER INSERT OR DELETE OR UPDATE ON public.freelance_expenses FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_freelance_expenses_trace`: `CREATE TRIGGER trg_freelance_expenses_trace BEFORE INSERT OR UPDATE ON public.freelance_expenses FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `freelance_invoice_items`

- **RLS Enabled**: `true`
- **Columns**: 15

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `invoice_id` | `uuid` | NO | `—` |
| `description` | `text` | NO | `—` |
| `quantity` | `numeric(10,2)` | NO | `1` |
| `unit_price` | `numeric(12,2)` | NO | `0` |
| `total_price` | `numeric(12,2)` | NO | `0` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `freelance_invoice_items_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `freelance_invoice_items_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `freelance_invoice_items_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `freelance_invoice_items_invoice_id_fkey` (`f`): `FOREIGN KEY (invoice_id) REFERENCES freelance_invoices(id) ON DELETE CASCADE`
- `freelance_invoice_items_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `freelance_invoice_items_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_freelance_invoice_items_audit`: `CREATE TRIGGER trg_freelance_invoice_items_audit AFTER INSERT OR DELETE OR UPDATE ON public.freelance_invoice_items FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_freelance_invoice_items_trace`: `CREATE TRIGGER trg_freelance_invoice_items_trace BEFORE INSERT OR UPDATE ON public.freelance_invoice_items FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `freelance_invoices`

- **RLS Enabled**: `true`
- **Columns**: 27

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `client_id` | `uuid` | NO | `—` |
| `invoice_number` | `text` | NO | `—` |
| `currency` | `text` | NO | `'USD'::text` |
| `issue_date` | `date` | NO | `CURRENT_DATE` |
| `due_date` | `date` | NO | `—` |
| `status` | `text` | NO | `'Draft'::text` |
| `items` | `jsonb` | NO | `'[]'::jsonb` |
| `subtotal` | `numeric` | NO | `0` |
| `tax_percent` | `numeric` | NO | `0` |
| `tax_amount` | `numeric` | NO | `0` |
| `total_amount` | `numeric` | NO | `0` |
| `payment_details` | `jsonb` | YES | `—` |
| `notes` | `text` | YES | `—` |
| `paid_at` | `timestamp with time zone` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `business_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `client_name` | `text` | YES | `—` |
| `client_company` | `text` | YES | `—` |
| `client_email` | `text` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `freelance_invoices_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `freelance_invoices_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `freelance_invoices_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `freelance_invoices_client_id_fkey` (`f`): `FOREIGN KEY (client_id) REFERENCES freelance_clients(id) ON DELETE CASCADE`
- `freelance_invoices_pkey` (`p`): `PRIMARY KEY (id)`
- `freelance_invoices_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `freelance_invoices_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_freelance_invoices_audit`: `CREATE TRIGGER trg_freelance_invoices_audit AFTER INSERT OR DELETE OR UPDATE ON public.freelance_invoices FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_freelance_invoices_trace`: `CREATE TRIGGER trg_freelance_invoices_trace BEFORE INSERT OR UPDATE ON public.freelance_invoices FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `freelance_projects`

- **RLS Enabled**: `true`
- **Columns**: 24

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `client_id` | `uuid` | NO | `—` |
| `title` | `text` | NO | `—` |
| `description` | `text` | YES | `—` |
| `pricing_model` | `text` | NO | `'Hourly'::text` |
| `currency` | `text` | NO | `'USD'::text` |
| `budget` | `numeric` | NO | `0` |
| `hourly_rate` | `numeric` | YES | `—` |
| `estimated_hours` | `numeric` | NO | `0` |
| `logged_hours` | `numeric` | NO | `0` |
| `stage` | `text` | NO | `'Briefing'::text` |
| `start_date` | `date` | NO | `CURRENT_DATE` |
| `deadline` | `date` | YES | `—` |
| `deliverables` | `jsonb` | NO | `'[]'::jsonb` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `business_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `client_name` | `text` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `freelance_projects_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `freelance_projects_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `freelance_projects_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `freelance_projects_client_id_fkey` (`f`): `FOREIGN KEY (client_id) REFERENCES freelance_clients(id) ON DELETE CASCADE`
- `freelance_projects_pkey` (`p`): `PRIMARY KEY (id)`
- `freelance_projects_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `freelance_projects_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_freelance_projects_audit`: `CREATE TRIGGER trg_freelance_projects_audit AFTER INSERT OR DELETE OR UPDATE ON public.freelance_projects FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_freelance_projects_trace`: `CREATE TRIGGER trg_freelance_projects_trace BEFORE INSERT OR UPDATE ON public.freelance_projects FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `freelance_proposals`

- **RLS Enabled**: `true`
- **Columns**: 23

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | YES | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `title` | `text` | NO | `—` |
| `client_name` | `text` | NO | `—` |
| `amount` | `numeric` | NO | `0` |
| `currency` | `text` | NO | `'DZD'::text` |
| `status` | `text` | NO | `'draft'::text` |
| `valid_until` | `date` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `client_company` | `text` | YES | `—` |
| `client_email` | `text` | YES | `—` |
| `overview` | `text` | YES | `—` |
| `scope_items` | `jsonb` | NO | `'[]'::jsonb` |
| `pricing_model` | `text` | NO | `'Fixed'::text` |
| `proposed_budget` | `numeric(12,2)` | NO | `0` |
| `estimated_timeline_weeks` | `integer` | NO | `4` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `freelance_proposals_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `freelance_proposals_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `freelance_proposals_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `freelance_proposals_pkey` (`p`): `PRIMARY KEY (id)`
- `freelance_proposals_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `freelance_proposals_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_freelance_proposals_audit`: `CREATE TRIGGER trg_freelance_proposals_audit AFTER INSERT OR DELETE OR UPDATE ON public.freelance_proposals FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_freelance_proposals_trace`: `CREATE TRIGGER trg_freelance_proposals_trace BEFORE INSERT OR UPDATE ON public.freelance_proposals FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `freelance_services`

- **RLS Enabled**: `true`
- **Columns**: 16

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `title` | `text` | NO | `—` |
| `description` | `text` | YES | `—` |
| `pricing_model` | `text` | NO | `'Fixed'::text` |
| `unit_price` | `numeric(12,2)` | NO | `0` |
| `currency` | `text` | NO | `'DZD'::text` |
| `is_active` | `boolean` | NO | `true` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `freelance_services_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `freelance_services_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `freelance_services_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `freelance_services_pkey` (`p`): `PRIMARY KEY (id)`
- `freelance_services_pricing_model_check` (`c`): `CHECK ((pricing_model = ANY (ARRAY['Fixed'::text, 'Hourly'::text, 'Retainer'::text])))`

**RLS Policies**

- `freelance_services_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_freelance_services_audit`: `CREATE TRIGGER trg_freelance_services_audit AFTER INSERT OR DELETE OR UPDATE ON public.freelance_services FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_freelance_services_trace`: `CREATE TRIGGER trg_freelance_services_trace BEFORE INSERT OR UPDATE ON public.freelance_services FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `freelance_staff`

- **RLS Enabled**: `true`
- **Columns**: 14

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `full_name` | `text` | NO | `—` |
| `specialty` | `text` | YES | `—` |
| `default_hourly_rate` | `numeric(12,2)` | NO | `0` |
| `is_active` | `boolean` | NO | `true` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `freelance_staff_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `freelance_staff_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `freelance_staff_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `freelance_staff_pkey` (`p`): `PRIMARY KEY (id)`
- `freelance_staff_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `freelance_staff_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_freelance_staff_audit`: `CREATE TRIGGER trg_freelance_staff_audit AFTER INSERT OR DELETE OR UPDATE ON public.freelance_staff FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_freelance_staff_trace`: `CREATE TRIGGER trg_freelance_staff_trace BEFORE INSERT OR UPDATE ON public.freelance_staff FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `freelance_time_logs`

- **RLS Enabled**: `true`
- **Columns**: 22

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `client_id` | `uuid` | NO | `—` |
| `project_id` | `uuid` | NO | `—` |
| `deliverable_id` | `text` | YES | `—` |
| `task_description` | `text` | NO | `—` |
| `duration_seconds` | `integer` | NO | `0` |
| `is_billable` | `boolean` | NO | `true` |
| `is_invoiced` | `boolean` | NO | `false` |
| `rate_at_moment` | `numeric` | NO | `0` |
| `currency` | `text` | NO | `'USD'::text` |
| `date` | `date` | NO | `CURRENT_DATE` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `business_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `client_name` | `text` | YES | `—` |
| `project_title` | `text` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `freelance_time_logs_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `freelance_time_logs_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `freelance_time_logs_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `freelance_time_logs_client_id_fkey` (`f`): `FOREIGN KEY (client_id) REFERENCES freelance_clients(id) ON DELETE CASCADE`
- `freelance_time_logs_pkey` (`p`): `PRIMARY KEY (id)`
- `freelance_time_logs_project_id_fkey` (`f`): `FOREIGN KEY (project_id) REFERENCES freelance_projects(id) ON DELETE CASCADE`
- `freelance_time_logs_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `freelance_time_logs_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_freelance_time_logs_audit`: `CREATE TRIGGER trg_freelance_time_logs_audit AFTER INSERT OR DELETE OR UPDATE ON public.freelance_time_logs FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_freelance_time_logs_trace`: `CREATE TRIGGER trg_freelance_time_logs_trace BEFORE INSERT OR UPDATE ON public.freelance_time_logs FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `garage_bays`

- **RLS Enabled**: `true`
- **Columns**: 16

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `bay_code` | `text` | NO | `—` |
| `name` | `text` | NO | `—` |
| `bay_type` | `text` | NO | `'Pont Élévateur'::text` |
| `status` | `text` | NO | `'Free'::text` |
| `active_work_order_id` | `uuid` | YES | `—` |
| `assigned_mechanic_name` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `garage_bays_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `garage_bays_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `garage_bays_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `garage_bays_pkey` (`p`): `PRIMARY KEY (id)`
- `garage_bays_status_check` (`c`): `CHECK ((status = ANY (ARRAY['Free'::text, 'Occupied'::text, 'Maintenance'::text])))`

**RLS Policies**

- `garage_bays_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_garage_bays_audit`: `CREATE TRIGGER trg_garage_bays_audit AFTER INSERT OR DELETE OR UPDATE ON public.garage_bays FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_garage_bays_trace`: `CREATE TRIGGER trg_garage_bays_trace BEFORE INSERT OR UPDATE ON public.garage_bays FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `garage_fleet_contracts`

- **RLS Enabled**: `true`
- **Columns**: 17

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `company_name` | `text` | NO | `—` |
| `contact_name` | `text` | YES | `—` |
| `phone` | `text` | YES | `—` |
| `vehicles_count` | `integer` | NO | `1` |
| `discount_percent` | `numeric(5,2)` | NO | `10` |
| `monthly_retainer_dzd` | `numeric(12,2)` | NO | `0` |
| `status` | `text` | NO | `'Active'::text` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `garage_fleet_contracts_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `garage_fleet_contracts_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `garage_fleet_contracts_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `garage_fleet_contracts_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `garage_fleet_contracts_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_garage_fleet_contracts_audit`: `CREATE TRIGGER trg_garage_fleet_contracts_audit AFTER INSERT OR DELETE OR UPDATE ON public.garage_fleet_contracts FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_garage_fleet_contracts_trace`: `CREATE TRIGGER trg_garage_fleet_contracts_trace BEFORE INSERT OR UPDATE ON public.garage_fleet_contracts FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `garage_invoices`

- **RLS Enabled**: `true`
- **Columns**: 20

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `invoice_number` | `text` | NO | `—` |
| `work_order_id` | `uuid` | YES | `—` |
| `client_name` | `text` | NO | `—` |
| `plate_number` | `text` | YES | `—` |
| `total_ht_dzd` | `numeric(12,2)` | NO | `0` |
| `tva_dzd` | `numeric(12,2)` | NO | `0` |
| `total_ttc_dzd` | `numeric(12,2)` | NO | `0` |
| `paid_amount_dzd` | `numeric(12,2)` | NO | `0` |
| `payment_method` | `text` | NO | `'Cash'::text` |
| `status` | `text` | NO | `'Unpaid'::text` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `garage_invoices_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `garage_invoices_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `garage_invoices_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `garage_invoices_pkey` (`p`): `PRIMARY KEY (id)`
- `garage_invoices_status_check` (`c`): `CHECK ((status = ANY (ARRAY['Unpaid'::text, 'Partial'::text, 'Paid'::text])))`
- `garage_invoices_work_order_id_fkey` (`f`): `FOREIGN KEY (work_order_id) REFERENCES garage_work_orders(id) ON DELETE SET NULL`

**RLS Policies**

- `garage_invoices_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_garage_invoices_audit`: `CREATE TRIGGER trg_garage_invoices_audit AFTER INSERT OR DELETE OR UPDATE ON public.garage_invoices FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_garage_invoices_trace`: `CREATE TRIGGER trg_garage_invoices_trace BEFORE INSERT OR UPDATE ON public.garage_invoices FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `garage_part_requisitions`

- **RLS Enabled**: `true`
- **Columns**: 16

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `work_order_id` | `uuid` | NO | `—` |
| `part_id` | `uuid` | NO | `—` |
| `part_name` | `text` | NO | `—` |
| `quantity` | `numeric(10,2)` | NO | `1` |
| `unit_price_dzd` | `numeric(12,2)` | NO | `0` |
| `status` | `text` | NO | `'Issued'::text` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `garage_part_requisitions_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `garage_part_requisitions_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `garage_part_requisitions_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `garage_part_requisitions_part_id_fkey` (`f`): `FOREIGN KEY (part_id) REFERENCES garage_parts(id) ON DELETE CASCADE`
- `garage_part_requisitions_pkey` (`p`): `PRIMARY KEY (id)`
- `garage_part_requisitions_status_check` (`c`): `CHECK ((status = ANY (ARRAY['Requested'::text, 'Issued'::text, 'Returned'::text])))`
- `garage_part_requisitions_work_order_id_fkey` (`f`): `FOREIGN KEY (work_order_id) REFERENCES garage_work_orders(id) ON DELETE CASCADE`

**RLS Policies**

- `garage_part_requisitions_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_garage_part_requisitions_audit`: `CREATE TRIGGER trg_garage_part_requisitions_audit AFTER INSERT OR DELETE OR UPDATE ON public.garage_part_requisitions FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_garage_part_requisitions_trace`: `CREATE TRIGGER trg_garage_part_requisitions_trace BEFORE INSERT OR UPDATE ON public.garage_part_requisitions FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `garage_parts`

- **RLS Enabled**: `true`
- **Columns**: 19

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `part_number` | `text` | NO | `—` |
| `name` | `text` | NO | `—` |
| `brand` | `text` | YES | `—` |
| `category` | `text` | NO | `'Pièces Moteur'::text` |
| `stock_quantity` | `numeric(12,2)` | NO | `0` |
| `min_stock` | `numeric(12,2)` | NO | `2` |
| `cost_dzd` | `numeric(12,2)` | NO | `0` |
| `sell_price_dzd` | `numeric(12,2)` | NO | `0` |
| `bin_location` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `garage_parts_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `garage_parts_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `garage_parts_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `garage_parts_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `garage_parts_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_garage_parts_audit`: `CREATE TRIGGER trg_garage_parts_audit AFTER INSERT OR DELETE OR UPDATE ON public.garage_parts FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_garage_parts_trace`: `CREATE TRIGGER trg_garage_parts_trace BEFORE INSERT OR UPDATE ON public.garage_parts FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `garage_purchase_orders`

- **RLS Enabled**: `true`
- **Columns**: 16

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `po_number` | `text` | NO | `—` |
| `supplier_id` | `uuid` | YES | `—` |
| `supplier_name` | `text` | NO | `—` |
| `items` | `jsonb` | NO | `'[]'::jsonb` |
| `total_dzd` | `numeric(12,2)` | NO | `0` |
| `status` | `text` | NO | `'Ordered'::text` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `garage_purchase_orders_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `garage_purchase_orders_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `garage_purchase_orders_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `garage_purchase_orders_pkey` (`p`): `PRIMARY KEY (id)`
- `garage_purchase_orders_status_check` (`c`): `CHECK ((status = ANY (ARRAY['Draft'::text, 'Ordered'::text, 'Received'::text, 'Cancelled'::text])))`
- `garage_purchase_orders_supplier_id_fkey` (`f`): `FOREIGN KEY (supplier_id) REFERENCES garage_suppliers(id) ON DELETE SET NULL`

**RLS Policies**

- `garage_purchase_orders_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_garage_purchase_orders_audit`: `CREATE TRIGGER trg_garage_purchase_orders_audit AFTER INSERT OR DELETE OR UPDATE ON public.garage_purchase_orders FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_garage_purchase_orders_trace`: `CREATE TRIGGER trg_garage_purchase_orders_trace BEFORE INSERT OR UPDATE ON public.garage_purchase_orders FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `garage_staff`

- **RLS Enabled**: `true`
- **Columns**: 14

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `full_name` | `text` | NO | `—` |
| `specialty` | `text` | NO | `'Mécanique'::text` |
| `hourly_labor_rate_dzd` | `numeric(12,2)` | NO | `2000` |
| `is_active` | `boolean` | NO | `true` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `garage_staff_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `garage_staff_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `garage_staff_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `garage_staff_pkey` (`p`): `PRIMARY KEY (id)`
- `garage_staff_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `garage_staff_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_garage_staff_audit`: `CREATE TRIGGER trg_garage_staff_audit AFTER INSERT OR DELETE OR UPDATE ON public.garage_staff FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_garage_staff_trace`: `CREATE TRIGGER trg_garage_staff_trace BEFORE INSERT OR UPDATE ON public.garage_staff FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `garage_suppliers`

- **RLS Enabled**: `true`
- **Columns**: 15

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `name` | `text` | NO | `—` |
| `phone` | `text` | YES | `—` |
| `wilaya` | `text` | YES | `—` |
| `specialty` | `text` | YES | `—` |
| `balance_dzd` | `numeric(12,2)` | NO | `0` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `garage_suppliers_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `garage_suppliers_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `garage_suppliers_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `garage_suppliers_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `garage_suppliers_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_garage_suppliers_audit`: `CREATE TRIGGER trg_garage_suppliers_audit AFTER INSERT OR DELETE OR UPDATE ON public.garage_suppliers FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_garage_suppliers_trace`: `CREATE TRIGGER trg_garage_suppliers_trace BEFORE INSERT OR UPDATE ON public.garage_suppliers FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `garage_vehicles`

- **RLS Enabled**: `true`
- **Columns**: 21

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `plate_number` | `text` | NO | `—` |
| `vin` | `text` | YES | `—` |
| `make` | `text` | NO | `—` |
| `model` | `text` | NO | `—` |
| `model_year` | `integer` | YES | `—` |
| `fuel_type` | `text` | YES | `'Essence'::text` |
| `mileage_km` | `integer` | NO | `0` |
| `owner_name` | `text` | NO | `—` |
| `owner_phone` | `text` | YES | `—` |
| `fleet_name` | `text` | YES | `—` |
| `notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `garage_vehicles_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `garage_vehicles_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `garage_vehicles_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `garage_vehicles_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `garage_vehicles_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_garage_vehicles_audit`: `CREATE TRIGGER trg_garage_vehicles_audit AFTER INSERT OR DELETE OR UPDATE ON public.garage_vehicles FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_garage_vehicles_trace`: `CREATE TRIGGER trg_garage_vehicles_trace BEFORE INSERT OR UPDATE ON public.garage_vehicles FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `garage_work_order_items`

- **RLS Enabled**: `true`
- **Columns**: 16

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `work_order_id` | `uuid` | NO | `—` |
| `item_type` | `text` | NO | `—` |
| `description` | `text` | NO | `—` |
| `quantity` | `numeric(10,2)` | NO | `1` |
| `unit_price_dzd` | `numeric(12,2)` | NO | `0` |
| `total_dzd` | `numeric(12,2)` | NO | `0` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `garage_work_order_items_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `garage_work_order_items_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `garage_work_order_items_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `garage_work_order_items_item_type_check` (`c`): `CHECK ((item_type = ANY (ARRAY['labor'::text, 'part'::text, 'diagnostic'::text])))`
- `garage_work_order_items_pkey` (`p`): `PRIMARY KEY (id)`
- `garage_work_order_items_work_order_id_fkey` (`f`): `FOREIGN KEY (work_order_id) REFERENCES garage_work_orders(id) ON DELETE CASCADE`

**RLS Policies**

- `garage_work_order_items_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_garage_work_order_items_audit`: `CREATE TRIGGER trg_garage_work_order_items_audit AFTER INSERT OR DELETE OR UPDATE ON public.garage_work_order_items FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_garage_work_order_items_trace`: `CREATE TRIGGER trg_garage_work_order_items_trace BEFORE INSERT OR UPDATE ON public.garage_work_order_items FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `garage_work_orders`

- **RLS Enabled**: `true`
- **Columns**: 25

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `order_number` | `text` | NO | `—` |
| `vehicle_id` | `uuid` | YES | `—` |
| `plate_number` | `text` | NO | `—` |
| `vehicle_label` | `text` | NO | `—` |
| `client_name` | `text` | NO | `—` |
| `client_phone` | `text` | YES | `—` |
| `bay_id` | `uuid` | YES | `—` |
| `mechanic_name` | `text` | YES | `—` |
| `intake_mileage_km` | `integer` | NO | `0` |
| `diagnostic_summary` | `text` | YES | `—` |
| `status` | `text` | NO | `'Intake'::text` |
| `labor_total_dzd` | `numeric(12,2)` | NO | `0` |
| `parts_total_dzd` | `numeric(12,2)` | NO | `0` |
| `total_ttc_dzd` | `numeric(12,2)` | NO | `0` |
| `promised_at` | `timestamp with time zone` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `garage_work_orders_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `garage_work_orders_bay_id_fkey` (`f`): `FOREIGN KEY (bay_id) REFERENCES garage_bays(id) ON DELETE SET NULL`
- `garage_work_orders_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `garage_work_orders_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `garage_work_orders_pkey` (`p`): `PRIMARY KEY (id)`
- `garage_work_orders_status_check` (`c`): `CHECK ((status = ANY (ARRAY['Intake'::text, 'Diagnosing'::text, 'WaitingParts'::text, 'InProgress'::text, 'QualityCheck'::text, 'Ready'::text, 'Delivered'::text])))`
- `garage_work_orders_vehicle_id_fkey` (`f`): `FOREIGN KEY (vehicle_id) REFERENCES garage_vehicles(id) ON DELETE SET NULL`

**RLS Policies**

- `garage_work_orders_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_garage_work_orders_audit`: `CREATE TRIGGER trg_garage_work_orders_audit AFTER INSERT OR DELETE OR UPDATE ON public.garage_work_orders FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_garage_work_orders_trace`: `CREATE TRIGGER trg_garage_work_orders_trace BEFORE INSERT OR UPDATE ON public.garage_work_orders FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `gym_check_ins`

- **RLS Enabled**: `true`
- **Columns**: 16

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `member_id` | `uuid` | NO | `—` |
| `member_name` | `text` | NO | `—` |
| `method` | `text` | NO | `'rfid'::text` |
| `status` | `text` | NO | `'granted'::text` |
| `remaining_sessions_after` | `integer` | YES | `—` |
| `checked_in_at` | `timestamp with time zone` | NO | `now()` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `gym_check_ins_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `gym_check_ins_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `gym_check_ins_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `gym_check_ins_member_id_fkey` (`f`): `FOREIGN KEY (member_id) REFERENCES gym_members(id) ON DELETE CASCADE`
- `gym_check_ins_method_check` (`c`): `CHECK ((method = ANY (ARRAY['rfid'::text, 'qr'::text, 'manual'::text, 'turnstile'::text])))`
- `gym_check_ins_pkey` (`p`): `PRIMARY KEY (id)`
- `gym_check_ins_status_check` (`c`): `CHECK ((status = ANY (ARRAY['granted'::text, 'denied_expired'::text, 'denied_frozen'::text, 'denied_quota'::text])))`

**RLS Policies**

- `gym_check_ins_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_gym_check_ins_audit`: `CREATE TRIGGER trg_gym_check_ins_audit AFTER INSERT OR DELETE OR UPDATE ON public.gym_check_ins FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_gym_check_ins_trace`: `CREATE TRIGGER trg_gym_check_ins_trace BEFORE INSERT OR UPDATE ON public.gym_check_ins FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `gym_members`

- **RLS Enabled**: `true`
- **Columns**: 28

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `plan_id` | `uuid` | YES | `—` |
| `plan_name` | `text` | YES | `—` |
| `full_name` | `text` | NO | `—` |
| `email` | `text` | YES | `—` |
| `phone_number` | `text` | YES | `—` |
| `status` | `text` | NO | `'Active'::text` |
| `card_id` | `text` | YES | `—` |
| `rfid_tag` | `text` | YES | `—` |
| `barcode` | `text` | YES | `—` |
| `profile_image_url` | `text` | YES | `—` |
| `start_date` | `date` | NO | `CURRENT_DATE` |
| `expiration_date` | `date` | YES | `—` |
| `remaining_sessions` | `integer` | YES | `—` |
| `gender` | `text` | NO | `'Other'::text` |
| `notes` | `text` | YES | `—` |
| `emergency_contact_name` | `text` | YES | `—` |
| `emergency_contact_phone` | `text` | YES | `—` |
| `segment_data_json` | `jsonb` | NO | `'{}'::jsonb` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `gym_members_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `gym_members_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `gym_members_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `gym_members_pkey` (`p`): `PRIMARY KEY (id)`
- `gym_members_plan_id_fkey` (`f`): `FOREIGN KEY (plan_id) REFERENCES gym_plans(id) ON DELETE SET NULL`

**RLS Policies**

- `gym_members_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_gym_members_audit`: `CREATE TRIGGER trg_gym_members_audit AFTER INSERT OR DELETE OR UPDATE ON public.gym_members FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_gym_members_trace`: `CREATE TRIGGER trg_gym_members_trace BEFORE INSERT OR UPDATE ON public.gym_members FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `gym_plans`

- **RLS Enabled**: `true`
- **Columns**: 18

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `name` | `text` | NO | `—` |
| `description` | `text` | YES | `—` |
| `duration_days` | `integer` | NO | `30` |
| `session_quota` | `integer` | YES | `—` |
| `price_dzd` | `numeric(12,2)` | NO | `0` |
| `currency` | `text` | NO | `'DZD'::text` |
| `access_rules` | `jsonb` | NO | `'{}'::jsonb` |
| `is_active` | `boolean` | NO | `true` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `gym_plans_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `gym_plans_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `gym_plans_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `gym_plans_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `gym_plans_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_gym_plans_audit`: `CREATE TRIGGER trg_gym_plans_audit AFTER INSERT OR DELETE OR UPDATE ON public.gym_plans FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_gym_plans_trace`: `CREATE TRIGGER trg_gym_plans_trace BEFORE INSERT OR UPDATE ON public.gym_plans FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `gym_products`

- **RLS Enabled**: `true`
- **Columns**: 21

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `name` | `text` | NO | `—` |
| `description` | `text` | YES | `—` |
| `sku` | `text` | YES | `—` |
| `category` | `text` | NO | `'Supplements'::text` |
| `price_amount` | `numeric(12,2)` | NO | `0` |
| `cost_amount` | `numeric(12,2)` | NO | `0` |
| `stock_quantity` | `numeric(12,2)` | NO | `0` |
| `reorder_level` | `numeric(12,2)` | NO | `5` |
| `image_url` | `text` | YES | `—` |
| `is_pinned` | `boolean` | NO | `false` |
| `is_active` | `boolean` | NO | `true` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `gym_products_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `gym_products_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `gym_products_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `gym_products_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `gym_products_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_gym_products_audit`: `CREATE TRIGGER trg_gym_products_audit AFTER INSERT OR DELETE OR UPDATE ON public.gym_products FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_gym_products_trace`: `CREATE TRIGGER trg_gym_products_trace BEFORE INSERT OR UPDATE ON public.gym_products FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `gym_registration_leads`

- **RLS Enabled**: `true`
- **Columns**: 19

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `full_name` | `text` | NO | `—` |
| `email` | `text` | YES | `—` |
| `phone_number` | `text` | YES | `—` |
| `source` | `text` | NO | `'Web Form'::text` |
| `preferred_plan_name` | `text` | YES | `—` |
| `status` | `text` | NO | `'Pending'::text` |
| `notes` | `text` | YES | `—` |
| `requested_at` | `timestamp with time zone` | NO | `now()` |
| `processed_at` | `timestamp with time zone` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `gym_registration_leads_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `gym_registration_leads_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `gym_registration_leads_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `gym_registration_leads_pkey` (`p`): `PRIMARY KEY (id)`
- `gym_registration_leads_status_check` (`c`): `CHECK ((status = ANY (ARRAY['Pending'::text, 'Approved'::text, 'Declined'::text])))`

**RLS Policies**

- `gym_registration_leads_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_gym_registration_leads_audit`: `CREATE TRIGGER trg_gym_registration_leads_audit AFTER INSERT OR DELETE OR UPDATE ON public.gym_registration_leads FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_gym_registration_leads_trace`: `CREATE TRIGGER trg_gym_registration_leads_trace BEFORE INSERT OR UPDATE ON public.gym_registration_leads FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `gym_registrations`

- **RLS Enabled**: `true`
- **Columns**: 18

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `member_id` | `uuid` | YES | `—` |
| `plan_id` | `uuid` | YES | `—` |
| `plan_name` | `text` | YES | `—` |
| `amount_dzd` | `numeric(12,2)` | NO | `0` |
| `payment_method` | `text` | NO | `'Cash'::text` |
| `start_date` | `date` | NO | `CURRENT_DATE` |
| `end_date` | `date` | YES | `—` |
| `notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `gym_registrations_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `gym_registrations_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `gym_registrations_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `gym_registrations_member_id_fkey` (`f`): `FOREIGN KEY (member_id) REFERENCES gym_members(id) ON DELETE CASCADE`
- `gym_registrations_pkey` (`p`): `PRIMARY KEY (id)`
- `gym_registrations_plan_id_fkey` (`f`): `FOREIGN KEY (plan_id) REFERENCES gym_plans(id) ON DELETE SET NULL`

**RLS Policies**

- `gym_registrations_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_gym_registrations_audit`: `CREATE TRIGGER trg_gym_registrations_audit AFTER INSERT OR DELETE OR UPDATE ON public.gym_registrations FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_gym_registrations_trace`: `CREATE TRIGGER trg_gym_registrations_trace BEFORE INSERT OR UPDATE ON public.gym_registrations FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `gym_sale_items`

- **RLS Enabled**: `true`
- **Columns**: 16

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `sale_id` | `uuid` | NO | `—` |
| `product_id` | `uuid` | YES | `—` |
| `product_name` | `text` | NO | `—` |
| `quantity` | `numeric(12,2)` | NO | `1` |
| `unit_price` | `numeric(12,2)` | NO | `0` |
| `total_price` | `numeric(12,2)` | NO | `0` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `gym_sale_items_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `gym_sale_items_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `gym_sale_items_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `gym_sale_items_pkey` (`p`): `PRIMARY KEY (id)`
- `gym_sale_items_product_id_fkey` (`f`): `FOREIGN KEY (product_id) REFERENCES gym_products(id) ON DELETE SET NULL`
- `gym_sale_items_sale_id_fkey` (`f`): `FOREIGN KEY (sale_id) REFERENCES gym_sales(id) ON DELETE CASCADE`

**RLS Policies**

- `gym_sale_items_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_gym_sale_items_audit`: `CREATE TRIGGER trg_gym_sale_items_audit AFTER INSERT OR DELETE OR UPDATE ON public.gym_sale_items FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_gym_sale_items_trace`: `CREATE TRIGGER trg_gym_sale_items_trace BEFORE INSERT OR UPDATE ON public.gym_sale_items FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `gym_sales`

- **RLS Enabled**: `true`
- **Columns**: 17

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `member_id` | `uuid` | YES | `—` |
| `member_name` | `text` | YES | `—` |
| `receipt_number` | `text` | YES | `—` |
| `total_amount` | `numeric(12,2)` | NO | `0` |
| `payment_method` | `text` | NO | `'Cash'::text` |
| `notes` | `text` | YES | `—` |
| `sold_at` | `timestamp with time zone` | NO | `now()` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `gym_sales_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `gym_sales_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `gym_sales_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `gym_sales_member_id_fkey` (`f`): `FOREIGN KEY (member_id) REFERENCES gym_members(id) ON DELETE SET NULL`
- `gym_sales_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `gym_sales_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_gym_sales_audit`: `CREATE TRIGGER trg_gym_sales_audit AFTER INSERT OR DELETE OR UPDATE ON public.gym_sales FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_gym_sales_trace`: `CREATE TRIGGER trg_gym_sales_trace BEFORE INSERT OR UPDATE ON public.gym_sales FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `gym_schedule_events`

- **RLS Enabled**: `true`
- **Columns**: 19

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `title` | `text` | NO | `—` |
| `coach_name` | `text` | YES | `—` |
| `room_name` | `text` | YES | `—` |
| `day_of_week` | `integer` | YES | `—` |
| `start_time` | `text` | NO | `—` |
| `end_time` | `text` | NO | `—` |
| `capacity` | `integer` | NO | `20` |
| `enrolled_count` | `integer` | NO | `0` |
| `color_hex` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `gym_schedule_events_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `gym_schedule_events_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `gym_schedule_events_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `gym_schedule_events_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `gym_schedule_events_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_gym_schedule_events_audit`: `CREATE TRIGGER trg_gym_schedule_events_audit AFTER INSERT OR DELETE OR UPDATE ON public.gym_schedule_events FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_gym_schedule_events_trace`: `CREATE TRIGGER trg_gym_schedule_events_trace BEFORE INSERT OR UPDATE ON public.gym_schedule_events FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `gym_staff`

- **RLS Enabled**: `true`
- **Columns**: 17

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `full_name` | `text` | NO | `—` |
| `email` | `text` | YES | `—` |
| `phone` | `text` | YES | `—` |
| `role` | `text` | NO | `'Coach'::text` |
| `specialty` | `text` | YES | `—` |
| `commission_rate` | `numeric(5,2)` | NO | `0` |
| `is_active` | `boolean` | NO | `true` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `gym_staff_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `gym_staff_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `gym_staff_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `gym_staff_pkey` (`p`): `PRIMARY KEY (id)`
- `gym_staff_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `gym_staff_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_gym_staff_audit`: `CREATE TRIGGER trg_gym_staff_audit AFTER INSERT OR DELETE OR UPDATE ON public.gym_staff FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_gym_staff_trace`: `CREATE TRIGGER trg_gym_staff_trace BEFORE INSERT OR UPDATE ON public.gym_staff FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `gym_walk_in_tickets`

- **RLS Enabled**: `true`
- **Columns**: 17

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `visitor_name` | `text` | NO | `—` |
| `phone_number` | `text` | YES | `—` |
| `ticket_code` | `text` | NO | `—` |
| `amount_dzd` | `numeric(12,2)` | NO | `0` |
| `payment_method` | `text` | NO | `'Cash'::text` |
| `valid_date` | `date` | NO | `CURRENT_DATE` |
| `is_used` | `boolean` | NO | `false` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `gym_walk_in_tickets_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `gym_walk_in_tickets_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `gym_walk_in_tickets_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `gym_walk_in_tickets_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `gym_walk_in_tickets_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_gym_walk_in_tickets_audit`: `CREATE TRIGGER trg_gym_walk_in_tickets_audit AFTER INSERT OR DELETE OR UPDATE ON public.gym_walk_in_tickets FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_gym_walk_in_tickets_trace`: `CREATE TRIGGER trg_gym_walk_in_tickets_trace BEFORE INSERT OR UPDATE ON public.gym_walk_in_tickets FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `immutable_audit_logs`

- **RLS Enabled**: `true`
- **Columns**: 13

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | YES | `—` |
| `branch_id` | `uuid` | YES | `—` |
| `actor_auth_id` | `uuid` | YES | `—` |
| `actor_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `table_name` | `text` | NO | `—` |
| `record_id` | `uuid` | YES | `—` |
| `action` | `text` | NO | `—` |
| `old_data` | `jsonb` | YES | `—` |
| `new_data` | `jsonb` | YES | `—` |
| `occurred_at` | `timestamp with time zone` | NO | `now()` |

**Constraints**

- `immutable_audit_logs_action_check` (`c`): `CHECK ((action = ANY (ARRAY['INSERT'::text, 'UPDATE'::text, 'SOFT_DELETE'::text, 'DELETE'::text])))`
- `immutable_audit_logs_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `audit_logs_tenant_read` (**SELECT**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND ((branch_id IS NULL) OR can_access_branch(branch_id)))`

---

### Table: `legal_cash_receipts`

- **RLS Enabled**: `true`
- **Columns**: 17

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `receipt_number` | `text` | NO | `—` |
| `invoice_id` | `uuid` | YES | `—` |
| `client_name` | `text` | NO | `—` |
| `amount_dzd` | `numeric(14,2)` | NO | `0` |
| `payment_method` | `text` | NO | `'Cash'::text` |
| `received_date` | `date` | NO | `CURRENT_DATE` |
| `notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `legal_cash_receipts_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `legal_cash_receipts_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `legal_cash_receipts_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `legal_cash_receipts_invoice_id_fkey` (`f`): `FOREIGN KEY (invoice_id) REFERENCES legal_invoices(id) ON DELETE SET NULL`
- `legal_cash_receipts_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `legal_cash_receipts_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_legal_cash_receipts_audit`: `CREATE TRIGGER trg_legal_cash_receipts_audit AFTER INSERT OR DELETE OR UPDATE ON public.legal_cash_receipts FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_legal_cash_receipts_trace`: `CREATE TRIGGER trg_legal_cash_receipts_trace BEFORE INSERT OR UPDATE ON public.legal_cash_receipts FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `legal_clients`

- **RLS Enabled**: `true`
- **Columns**: 18

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `full_name` | `text` | NO | `—` |
| `client_kind` | `text` | NO | `'Individual'::text` |
| `phone` | `text` | YES | `—` |
| `email` | `text` | YES | `—` |
| `nif` | `text` | YES | `—` |
| `rc_number` | `text` | YES | `—` |
| `address` | `text` | YES | `—` |
| `escrow_balance_dzd` | `numeric(14,2)` | NO | `0` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `legal_clients_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `legal_clients_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `legal_clients_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `legal_clients_client_kind_check` (`c`): `CHECK ((client_kind = ANY (ARRAY['Individual'::text, 'Corporate'::text])))`
- `legal_clients_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `legal_clients_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_legal_clients_audit`: `CREATE TRIGGER trg_legal_clients_audit AFTER INSERT OR DELETE OR UPDATE ON public.legal_clients FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_legal_clients_trace`: `CREATE TRIGGER trg_legal_clients_trace BEFORE INSERT OR UPDATE ON public.legal_clients FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `legal_deadlines`

- **RLS Enabled**: `true`
- **Columns**: 17

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `matter_id` | `uuid` | NO | `—` |
| `title` | `text` | NO | `—` |
| `deadline_type` | `text` | NO | `'Appel'::text` |
| `due_date` | `date` | NO | `—` |
| `is_forclusion_critical` | `boolean` | NO | `false` |
| `is_completed` | `boolean` | NO | `false` |
| `completed_at` | `timestamp with time zone` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `legal_deadlines_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `legal_deadlines_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `legal_deadlines_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `legal_deadlines_deadline_type_check` (`c`): `CHECK ((deadline_type = ANY (ARRAY['Appel'::text, 'Cassation'::text, 'FiscalG50'::text, 'CNAS'::text, 'DepotMemoire'::text, 'Autre'::text])))`
- `legal_deadlines_matter_id_fkey` (`f`): `FOREIGN KEY (matter_id) REFERENCES legal_matters(id) ON DELETE CASCADE`
- `legal_deadlines_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `legal_deadlines_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_legal_deadlines_audit`: `CREATE TRIGGER trg_legal_deadlines_audit AFTER INSERT OR DELETE OR UPDATE ON public.legal_deadlines FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_legal_deadlines_trace`: `CREATE TRIGGER trg_legal_deadlines_trace BEFORE INSERT OR UPDATE ON public.legal_deadlines FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `legal_disbursements`

- **RLS Enabled**: `true`
- **Columns**: 16

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `matter_id` | `uuid` | NO | `—` |
| `label` | `text` | NO | `—` |
| `category` | `text` | NO | `'Timbre & Enregistrement'::text` |
| `amount_dzd` | `numeric(12,2)` | NO | `0` |
| `is_rebilled` | `boolean` | NO | `false` |
| `incurred_date` | `date` | NO | `CURRENT_DATE` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `legal_disbursements_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `legal_disbursements_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `legal_disbursements_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `legal_disbursements_matter_id_fkey` (`f`): `FOREIGN KEY (matter_id) REFERENCES legal_matters(id) ON DELETE CASCADE`
- `legal_disbursements_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `legal_disbursements_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_legal_disbursements_audit`: `CREATE TRIGGER trg_legal_disbursements_audit AFTER INSERT OR DELETE OR UPDATE ON public.legal_disbursements FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_legal_disbursements_trace`: `CREATE TRIGGER trg_legal_disbursements_trace BEFORE INSERT OR UPDATE ON public.legal_disbursements FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `legal_documents`

- **RLS Enabled**: `true`
- **Columns**: 15

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `matter_id` | `uuid` | YES | `—` |
| `title` | `text` | NO | `—` |
| `doc_category` | `text` | NO | `'Acte'::text` |
| `file_url` | `text` | YES | `—` |
| `confidentiality_level` | `text` | NO | `'Confidential'::text` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `legal_documents_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `legal_documents_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `legal_documents_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `legal_documents_matter_id_fkey` (`f`): `FOREIGN KEY (matter_id) REFERENCES legal_matters(id) ON DELETE SET NULL`
- `legal_documents_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `legal_documents_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_legal_documents_audit`: `CREATE TRIGGER trg_legal_documents_audit AFTER INSERT OR DELETE OR UPDATE ON public.legal_documents FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_legal_documents_trace`: `CREATE TRIGGER trg_legal_documents_trace BEFORE INSERT OR UPDATE ON public.legal_documents FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `legal_escrow_movements`

- **RLS Enabled**: `true`
- **Columns**: 16

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `client_id` | `uuid` | NO | `—` |
| `matter_id` | `uuid` | YES | `—` |
| `movement_type` | `text` | NO | `—` |
| `amount_dzd` | `numeric(14,2)` | NO | `—` |
| `reference` | `text` | NO | `—` |
| `notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `legal_escrow_movements_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `legal_escrow_movements_amount_dzd_check` (`c`): `CHECK ((amount_dzd > (0)::numeric))`
- `legal_escrow_movements_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `legal_escrow_movements_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `legal_escrow_movements_client_id_fkey` (`f`): `FOREIGN KEY (client_id) REFERENCES legal_clients(id) ON DELETE CASCADE`
- `legal_escrow_movements_matter_id_fkey` (`f`): `FOREIGN KEY (matter_id) REFERENCES legal_matters(id) ON DELETE SET NULL`
- `legal_escrow_movements_movement_type_check` (`c`): `CHECK ((movement_type = ANY (ARRAY['deposit'::text, 'withdrawal'::text, 'fee_transfer'::text])))`
- `legal_escrow_movements_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `legal_escrow_movements_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_legal_escrow_movements_audit`: `CREATE TRIGGER trg_legal_escrow_movements_audit AFTER INSERT OR DELETE OR UPDATE ON public.legal_escrow_movements FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_legal_escrow_movements_trace`: `CREATE TRIGGER trg_legal_escrow_movements_trace BEFORE INSERT OR UPDATE ON public.legal_escrow_movements FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `legal_hearings`

- **RLS Enabled**: `true`
- **Columns**: 18

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `matter_id` | `uuid` | NO | `—` |
| `matter_title` | `text` | NO | `—` |
| `court_name` | `text` | NO | `—` |
| `chamber` | `text` | YES | `—` |
| `hearing_at` | `timestamp with time zone` | NO | `—` |
| `counsel_name` | `text` | YES | `—` |
| `status` | `text` | NO | `'Scheduled'::text` |
| `outcome_notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `legal_hearings_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `legal_hearings_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `legal_hearings_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `legal_hearings_matter_id_fkey` (`f`): `FOREIGN KEY (matter_id) REFERENCES legal_matters(id) ON DELETE CASCADE`
- `legal_hearings_pkey` (`p`): `PRIMARY KEY (id)`
- `legal_hearings_status_check` (`c`): `CHECK ((status = ANY (ARRAY['Scheduled'::text, 'Postponed'::text, 'Held'::text, 'JudgmentRendered'::text])))`

**RLS Policies**

- `legal_hearings_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_legal_hearings_audit`: `CREATE TRIGGER trg_legal_hearings_audit AFTER INSERT OR DELETE OR UPDATE ON public.legal_hearings FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_legal_hearings_trace`: `CREATE TRIGGER trg_legal_hearings_trace BEFORE INSERT OR UPDATE ON public.legal_hearings FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `legal_invoices`

- **RLS Enabled**: `true`
- **Columns**: 22

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `invoice_number` | `text` | NO | `—` |
| `matter_id` | `uuid` | YES | `—` |
| `client_id` | `uuid` | YES | `—` |
| `client_name` | `text` | NO | `—` |
| `fees_ht_dzd` | `numeric(14,2)` | NO | `0` |
| `disbursements_dzd` | `numeric(14,2)` | NO | `0` |
| `tva_dzd` | `numeric(14,2)` | NO | `0` |
| `total_ttc_dzd` | `numeric(14,2)` | NO | `0` |
| `paid_amount_dzd` | `numeric(14,2)` | NO | `0` |
| `status` | `text` | NO | `'Sent'::text` |
| `issue_date` | `date` | NO | `CURRENT_DATE` |
| `due_date` | `date` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `legal_invoices_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `legal_invoices_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `legal_invoices_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `legal_invoices_client_id_fkey` (`f`): `FOREIGN KEY (client_id) REFERENCES legal_clients(id) ON DELETE SET NULL`
- `legal_invoices_matter_id_fkey` (`f`): `FOREIGN KEY (matter_id) REFERENCES legal_matters(id) ON DELETE SET NULL`
- `legal_invoices_pkey` (`p`): `PRIMARY KEY (id)`
- `legal_invoices_status_check` (`c`): `CHECK ((status = ANY (ARRAY['Draft'::text, 'Sent'::text, 'Partial'::text, 'Paid'::text])))`

**RLS Policies**

- `legal_invoices_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_legal_invoices_audit`: `CREATE TRIGGER trg_legal_invoices_audit AFTER INSERT OR DELETE OR UPDATE ON public.legal_invoices FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_legal_invoices_trace`: `CREATE TRIGGER trg_legal_invoices_trace BEFORE INSERT OR UPDATE ON public.legal_invoices FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `legal_matters`

- **RLS Enabled**: `true`
- **Columns**: 24

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `matter_number` | `text` | NO | `—` |
| `title` | `text` | NO | `—` |
| `practice_area` | `text` | NO | `'Droit des Affaires'::text` |
| `jurisdiction` | `text` | YES | `—` |
| `court_case_number` | `text` | YES | `—` |
| `client_id` | `uuid` | YES | `—` |
| `client_name` | `text` | NO | `—` |
| `opposing_party` | `text` | YES | `—` |
| `lead_counsel_name` | `text` | YES | `—` |
| `fee_model` | `text` | NO | `'Forfait'::text` |
| `agreed_fee_dzd` | `numeric(14,2)` | NO | `0` |
| `status` | `text` | NO | `'Open'::text` |
| `opened_date` | `date` | NO | `CURRENT_DATE` |
| `notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `legal_matters_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `legal_matters_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `legal_matters_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `legal_matters_client_id_fkey` (`f`): `FOREIGN KEY (client_id) REFERENCES legal_clients(id) ON DELETE SET NULL`
- `legal_matters_fee_model_check` (`c`): `CHECK ((fee_model = ANY (ARRAY['Forfait'::text, 'Horaire'::text, 'Abonnement'::text, 'Résultat'::text])))`
- `legal_matters_pkey` (`p`): `PRIMARY KEY (id)`
- `legal_matters_status_check` (`c`): `CHECK ((status = ANY (ARRAY['Open'::text, 'Instruction'::text, 'Hearing'::text, 'Deliberation'::text, 'Appeal'::text, 'Closed'::text, 'Archived'::text])))`

**RLS Policies**

- `legal_matters_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_legal_matters_audit`: `CREATE TRIGGER trg_legal_matters_audit AFTER INSERT OR DELETE OR UPDATE ON public.legal_matters FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_legal_matters_trace`: `CREATE TRIGGER trg_legal_matters_trace BEFORE INSERT OR UPDATE ON public.legal_matters FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `legal_staff`

- **RLS Enabled**: `true`
- **Columns**: 15

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `full_name` | `text` | NO | `—` |
| `title` | `text` | NO | `'Avocat'::text` |
| `bar_number` | `text` | YES | `—` |
| `hourly_rate_dzd` | `numeric(12,2)` | NO | `8000` |
| `is_active` | `boolean` | NO | `true` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `legal_staff_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `legal_staff_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `legal_staff_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `legal_staff_pkey` (`p`): `PRIMARY KEY (id)`
- `legal_staff_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `legal_staff_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_legal_staff_audit`: `CREATE TRIGGER trg_legal_staff_audit AFTER INSERT OR DELETE OR UPDATE ON public.legal_staff FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_legal_staff_trace`: `CREATE TRIGGER trg_legal_staff_trace BEFORE INSERT OR UPDATE ON public.legal_staff FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `legal_time_entries`

- **RLS Enabled**: `true`
- **Columns**: 18

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `matter_id` | `uuid` | YES | `—` |
| `counsel_name` | `text` | NO | `—` |
| `description` | `text` | NO | `—` |
| `duration_minutes` | `integer` | NO | `60` |
| `hourly_rate_dzd` | `numeric(12,2)` | NO | `8000` |
| `is_billable` | `boolean` | NO | `true` |
| `is_billed` | `boolean` | NO | `false` |
| `entry_date` | `date` | NO | `CURRENT_DATE` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `legal_time_entries_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `legal_time_entries_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `legal_time_entries_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `legal_time_entries_matter_id_fkey` (`f`): `FOREIGN KEY (matter_id) REFERENCES legal_matters(id) ON DELETE SET NULL`
- `legal_time_entries_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `legal_time_entries_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_legal_time_entries_audit`: `CREATE TRIGGER trg_legal_time_entries_audit AFTER INSERT OR DELETE OR UPDATE ON public.legal_time_entries FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_legal_time_entries_trace`: `CREATE TRIGGER trg_legal_time_entries_trace BEFORE INSERT OR UPDATE ON public.legal_time_entries FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `license_vouchers`

- **RLS Enabled**: `true`
- **Columns**: 10

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `code` | `text` | NO | `—` |
| `plan_id` | `uuid` | NO | `—` |
| `duration_months` | `integer` | NO | `'-1'::integer` |
| `is_redeemed` | `boolean` | NO | `false` |
| `redeemed_by` | `uuid` | YES | `—` |
| `redeemed_at` | `timestamp with time zone` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `created_by_note` | `text` | YES | `—` |
| `redeemed_by_account_id` | `uuid` | YES | `—` |

**Constraints**

- `chk_duration` (`c`): `CHECK (((duration_months = '-1'::integer) OR (duration_months > 0)))`
- `fk_voucher_plan` (`f`): `FOREIGN KEY (plan_id) REFERENCES subscription_plans(id) ON DELETE RESTRICT`
- `fk_voucher_redeemed_by` (`f`): `FOREIGN KEY (redeemed_by) REFERENCES accounts(id) ON DELETE SET NULL`
- `license_vouchers_code_key` (`u`): `UNIQUE (code)`
- `license_vouchers_pkey` (`p`): `PRIMARY KEY (id)`
- `license_vouchers_redeemed_by_account_id_fkey` (`f`): `FOREIGN KEY (redeemed_by_account_id) REFERENCES accounts(id) ON DELETE SET NULL`

**RLS Policies**

- `license_vouchers_no_direct_access` (**ALL**, roles: `authenticated`)
  - USING: `false`
  - WITH CHECK: `false`
- `vouchers_redeemer_read` (**SELECT**, roles: `authenticated`)
  - USING: `(redeemed_by = auth.uid())`

---

### Table: `logistics_courier_bags`

- **RLS Enabled**: `true`
- **Columns**: 20

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `bag_code` | `text` | NO | `—` |
| `seal_number` | `text` | YES | `—` |
| `origin_hub` | `text` | NO | `—` |
| `destination_wilaya` | `text` | NO | `—` |
| `driver_id` | `uuid` | YES | `—` |
| `driver_name` | `text` | YES | `—` |
| `parcel_count` | `integer` | NO | `0` |
| `status` | `text` | NO | `'Open'::text` |
| `sealed_at` | `timestamp with time zone` | YES | `—` |
| `discharged_at` | `timestamp with time zone` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `logistics_courier_bags_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `logistics_courier_bags_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `logistics_courier_bags_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `logistics_courier_bags_driver_id_fkey` (`f`): `FOREIGN KEY (driver_id) REFERENCES logistics_drivers(id) ON DELETE SET NULL`
- `logistics_courier_bags_pkey` (`p`): `PRIMARY KEY (id)`
- `logistics_courier_bags_status_check` (`c`): `CHECK ((status = ANY (ARRAY['Open'::text, 'Sealed'::text, 'InTransit'::text, 'Discharged'::text])))`

**RLS Policies**

- `logistics_courier_bags_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_logistics_courier_bags_audit`: `CREATE TRIGGER trg_logistics_courier_bags_audit AFTER INSERT OR DELETE OR UPDATE ON public.logistics_courier_bags FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_logistics_courier_bags_trace`: `CREATE TRIGGER trg_logistics_courier_bags_trace BEFORE INSERT OR UPDATE ON public.logistics_courier_bags FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `logistics_discharges`

- **RLS Enabled**: `true`
- **Columns**: 18

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `discharge_number` | `text` | NO | `—` |
| `driver_id` | `uuid` | NO | `—` |
| `driver_name` | `text` | NO | `—` |
| `bag_id` | `uuid` | YES | `—` |
| `collected_cash_dzd` | `numeric(14,2)` | NO | `0` |
| `delivered_count` | `integer` | NO | `0` |
| `returned_count` | `integer` | NO | `0` |
| `discharged_at` | `timestamp with time zone` | NO | `now()` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `logistics_discharges_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `logistics_discharges_bag_id_fkey` (`f`): `FOREIGN KEY (bag_id) REFERENCES logistics_courier_bags(id) ON DELETE SET NULL`
- `logistics_discharges_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `logistics_discharges_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `logistics_discharges_driver_id_fkey` (`f`): `FOREIGN KEY (driver_id) REFERENCES logistics_drivers(id) ON DELETE CASCADE`
- `logistics_discharges_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `logistics_discharges_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_logistics_discharges_audit`: `CREATE TRIGGER trg_logistics_discharges_audit AFTER INSERT OR DELETE OR UPDATE ON public.logistics_discharges FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_logistics_discharges_trace`: `CREATE TRIGGER trg_logistics_discharges_trace BEFORE INSERT OR UPDATE ON public.logistics_discharges FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `logistics_drivers`

- **RLS Enabled**: `true`
- **Columns**: 16

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `full_name` | `text` | NO | `—` |
| `phone` | `text` | NO | `—` |
| `assigned_wilaya` | `text` | YES | `—` |
| `vehicle_id` | `uuid` | YES | `—` |
| `cash_on_hand_dzd` | `numeric(14,2)` | NO | `0` |
| `is_active` | `boolean` | NO | `true` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `logistics_drivers_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `logistics_drivers_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `logistics_drivers_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `logistics_drivers_pkey` (`p`): `PRIMARY KEY (id)`
- `logistics_drivers_vehicle_id_fkey` (`f`): `FOREIGN KEY (vehicle_id) REFERENCES logistics_fleet(id) ON DELETE SET NULL`

**RLS Policies**

- `logistics_drivers_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_logistics_drivers_audit`: `CREATE TRIGGER trg_logistics_drivers_audit AFTER INSERT OR DELETE OR UPDATE ON public.logistics_drivers FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_logistics_drivers_trace`: `CREATE TRIGGER trg_logistics_drivers_trace BEFORE INSERT OR UPDATE ON public.logistics_drivers FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `logistics_fleet`

- **RLS Enabled**: `true`
- **Columns**: 15

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `plate_number` | `text` | NO | `—` |
| `vehicle_model` | `text` | NO | `—` |
| `vehicle_type` | `text` | NO | `'Fourgon'::text` |
| `capacity_kg` | `numeric(10,2)` | NO | `1500` |
| `status` | `text` | NO | `'Available'::text` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `logistics_fleet_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `logistics_fleet_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `logistics_fleet_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `logistics_fleet_pkey` (`p`): `PRIMARY KEY (id)`
- `logistics_fleet_status_check` (`c`): `CHECK ((status = ANY (ARRAY['Available'::text, 'OnRoute'::text, 'Maintenance'::text])))`

**RLS Policies**

- `logistics_fleet_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_logistics_fleet_audit`: `CREATE TRIGGER trg_logistics_fleet_audit AFTER INSERT OR DELETE OR UPDATE ON public.logistics_fleet FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_logistics_fleet_trace`: `CREATE TRIGGER trg_logistics_fleet_trace BEFORE INSERT OR UPDATE ON public.logistics_fleet FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `logistics_merchants`

- **RLS Enabled**: `true`
- **Columns**: 16

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `store_name` | `text` | NO | `—` |
| `contact_name` | `text` | YES | `—` |
| `phone` | `text` | NO | `—` |
| `rib_ccp` | `text` | YES | `—` |
| `cod_fee_percent` | `numeric(5,2)` | NO | `1.5` |
| `pending_cod_balance_dzd` | `numeric(14,2)` | NO | `0` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `logistics_merchants_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `logistics_merchants_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `logistics_merchants_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `logistics_merchants_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `logistics_merchants_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_logistics_merchants_audit`: `CREATE TRIGGER trg_logistics_merchants_audit AFTER INSERT OR DELETE OR UPDATE ON public.logistics_merchants FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_logistics_merchants_trace`: `CREATE TRIGGER trg_logistics_merchants_trace BEFORE INSERT OR UPDATE ON public.logistics_merchants FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `logistics_parcel_events`

- **RLS Enabled**: `true`
- **Columns**: 15

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `parcel_id` | `uuid` | NO | `—` |
| `status` | `text` | NO | `—` |
| `location` | `text` | YES | `—` |
| `notes` | `text` | YES | `—` |
| `occurred_at` | `timestamp with time zone` | NO | `now()` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `logistics_parcel_events_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `logistics_parcel_events_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `logistics_parcel_events_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `logistics_parcel_events_parcel_id_fkey` (`f`): `FOREIGN KEY (parcel_id) REFERENCES logistics_parcels(id) ON DELETE CASCADE`
- `logistics_parcel_events_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `logistics_parcel_events_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_logistics_parcel_events_audit`: `CREATE TRIGGER trg_logistics_parcel_events_audit AFTER INSERT OR DELETE OR UPDATE ON public.logistics_parcel_events FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_logistics_parcel_events_trace`: `CREATE TRIGGER trg_logistics_parcel_events_trace BEFORE INSERT OR UPDATE ON public.logistics_parcel_events FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `logistics_parcels`

- **RLS Enabled**: `true`
- **Columns**: 27

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `tracking_code` | `text` | NO | `—` |
| `merchant_id` | `uuid` | YES | `—` |
| `merchant_name` | `text` | NO | `—` |
| `recipient_name` | `text` | NO | `—` |
| `recipient_phone` | `text` | NO | `—` |
| `wilaya_code` | `text` | NO | `—` |
| `wilaya_name` | `text` | NO | `—` |
| `commune` | `text` | YES | `—` |
| `delivery_mode` | `text` | NO | `'Domicile'::text` |
| `weight_kg` | `numeric(8,2)` | NO | `1` |
| `is_fragile` | `boolean` | NO | `false` |
| `cod_amount_dzd` | `numeric(12,2)` | NO | `0` |
| `delivery_fee_dzd` | `numeric(12,2)` | NO | `0` |
| `bag_id` | `uuid` | YES | `—` |
| `driver_id` | `uuid` | YES | `—` |
| `status` | `text` | NO | `'Created'::text` |
| `is_cod_remitted` | `boolean` | NO | `false` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `logistics_parcels_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `logistics_parcels_bag_id_fkey` (`f`): `FOREIGN KEY (bag_id) REFERENCES logistics_courier_bags(id) ON DELETE SET NULL`
- `logistics_parcels_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `logistics_parcels_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `logistics_parcels_delivery_mode_check` (`c`): `CHECK ((delivery_mode = ANY (ARRAY['Domicile'::text, 'StopDesk'::text])))`
- `logistics_parcels_driver_id_fkey` (`f`): `FOREIGN KEY (driver_id) REFERENCES logistics_drivers(id) ON DELETE SET NULL`
- `logistics_parcels_merchant_id_fkey` (`f`): `FOREIGN KEY (merchant_id) REFERENCES logistics_merchants(id) ON DELETE SET NULL`
- `logistics_parcels_pkey` (`p`): `PRIMARY KEY (id)`
- `logistics_parcels_status_check` (`c`): `CHECK ((status = ANY (ARRAY['Created'::text, 'PickedUp'::text, 'InHub'::text, 'InTransit'::text, 'OutForDelivery'::text, 'Delivered'::text, 'Returned'::text, 'Cancelled'::text])))`

**RLS Policies**

- `logistics_parcels_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_logistics_parcels_audit`: `CREATE TRIGGER trg_logistics_parcels_audit AFTER INSERT OR DELETE OR UPDATE ON public.logistics_parcels FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_logistics_parcels_trace`: `CREATE TRIGGER trg_logistics_parcels_trace BEFORE INSERT OR UPDATE ON public.logistics_parcels FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `logistics_remittances`

- **RLS Enabled**: `true`
- **Columns**: 20

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `remittance_number` | `text` | NO | `—` |
| `merchant_id` | `uuid` | NO | `—` |
| `merchant_name` | `text` | NO | `—` |
| `gross_cod_dzd` | `numeric(14,2)` | NO | `0` |
| `fees_deducted_dzd` | `numeric(14,2)` | NO | `0` |
| `net_paid_dzd` | `numeric(14,2)` | NO | `0` |
| `parcel_ids` | `jsonb` | NO | `'[]'::jsonb` |
| `payment_method` | `text` | NO | `'Virement CCP/BaridiMob'::text` |
| `status` | `text` | NO | `'Paid'::text` |
| `remitted_at` | `timestamp with time zone` | NO | `now()` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `logistics_remittances_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `logistics_remittances_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `logistics_remittances_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `logistics_remittances_merchant_id_fkey` (`f`): `FOREIGN KEY (merchant_id) REFERENCES logistics_merchants(id) ON DELETE CASCADE`
- `logistics_remittances_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `logistics_remittances_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_logistics_remittances_audit`: `CREATE TRIGGER trg_logistics_remittances_audit AFTER INSERT OR DELETE OR UPDATE ON public.logistics_remittances FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_logistics_remittances_trace`: `CREATE TRIGGER trg_logistics_remittances_trace BEFORE INSERT OR UPDATE ON public.logistics_remittances FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `logistics_staff`

- **RLS Enabled**: `true`
- **Columns**: 13

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `full_name` | `text` | NO | `—` |
| `role` | `text` | NO | `'Dispatcher'::text` |
| `is_active` | `boolean` | NO | `true` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `logistics_staff_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `logistics_staff_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `logistics_staff_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `logistics_staff_pkey` (`p`): `PRIMARY KEY (id)`
- `logistics_staff_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `logistics_staff_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_logistics_staff_audit`: `CREATE TRIGGER trg_logistics_staff_audit AFTER INSERT OR DELETE OR UPDATE ON public.logistics_staff FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_logistics_staff_trace`: `CREATE TRIGGER trg_logistics_staff_trace BEFORE INSERT OR UPDATE ON public.logistics_staff FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `logistics_tickets`

- **RLS Enabled**: `true`
- **Columns**: 16

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `parcel_id` | `uuid` | YES | `—` |
| `tracking_code` | `text` | YES | `—` |
| `subject` | `text` | NO | `—` |
| `priority` | `text` | NO | `'Normal'::text` |
| `status` | `text` | NO | `'Open'::text` |
| `resolution_notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `logistics_tickets_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `logistics_tickets_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `logistics_tickets_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `logistics_tickets_parcel_id_fkey` (`f`): `FOREIGN KEY (parcel_id) REFERENCES logistics_parcels(id) ON DELETE SET NULL`
- `logistics_tickets_pkey` (`p`): `PRIMARY KEY (id)`
- `logistics_tickets_priority_check` (`c`): `CHECK ((priority = ANY (ARRAY['Low'::text, 'Normal'::text, 'High'::text, 'Urgent'::text])))`
- `logistics_tickets_status_check` (`c`): `CHECK ((status = ANY (ARRAY['Open'::text, 'Investigating'::text, 'Resolved'::text, 'Closed'::text])))`

**RLS Policies**

- `logistics_tickets_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_logistics_tickets_audit`: `CREATE TRIGGER trg_logistics_tickets_audit AFTER INSERT OR DELETE OR UPDATE ON public.logistics_tickets FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_logistics_tickets_trace`: `CREATE TRIGGER trg_logistics_tickets_trace BEFORE INSERT OR UPDATE ON public.logistics_tickets FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `logistics_wilaya_tariffs`

- **RLS Enabled**: `true`
- **Columns**: 16

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `zone_id` | `text` | NO | `—` |
| `base_weight_kg` | `numeric(6,2)` | NO | `5` |
| `home_base_price_dzd` | `numeric(10,2)` | NO | `600` |
| `stop_desk_base_price_dzd` | `numeric(10,2)` | NO | `400` |
| `overweight_per_kg_dzd` | `numeric(10,2)` | NO | `50` |
| `fragile_handling_surcharge_dzd` | `numeric(10,2)` | NO | `150` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `logistics_wilaya_tariffs_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `logistics_wilaya_tariffs_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `logistics_wilaya_tariffs_branch_id_zone_id_key` (`u`): `UNIQUE (branch_id, zone_id)`
- `logistics_wilaya_tariffs_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `logistics_wilaya_tariffs_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `logistics_wilaya_tariffs_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_logistics_wilaya_tariffs_audit`: `CREATE TRIGGER trg_logistics_wilaya_tariffs_audit AFTER INSERT OR DELETE OR UPDATE ON public.logistics_wilaya_tariffs FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_logistics_wilaya_tariffs_trace`: `CREATE TRIGGER trg_logistics_wilaya_tariffs_trace BEFORE INSERT OR UPDATE ON public.logistics_wilaya_tariffs FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `medical_appointments`

- **RLS Enabled**: `true`
- **Columns**: 23

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `patient_id` | `uuid` | YES | `—` |
| `patient_name` | `text` | NO | `—` |
| `patient_phone` | `text` | YES | `—` |
| `doctor_id` | `uuid` | YES | `—` |
| `doctor_name` | `text` | NO | `—` |
| `department_name` | `text` | YES | `—` |
| `appointment_date` | `date` | NO | `CURRENT_DATE` |
| `start_time` | `text` | NO | `—` |
| `duration_minutes` | `integer` | NO | `30` |
| `reason` | `text` | YES | `—` |
| `triage_priority` | `text` | NO | `'Normal'::text` |
| `status` | `text` | NO | `'Scheduled'::text` |
| `notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `medical_appointments_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `medical_appointments_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `medical_appointments_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `medical_appointments_doctor_id_fkey` (`f`): `FOREIGN KEY (doctor_id) REFERENCES medical_staff(id) ON DELETE SET NULL`
- `medical_appointments_patient_id_fkey` (`f`): `FOREIGN KEY (patient_id) REFERENCES medical_patients(id) ON DELETE SET NULL`
- `medical_appointments_pkey` (`p`): `PRIMARY KEY (id)`
- `medical_appointments_status_check` (`c`): `CHECK ((status = ANY (ARRAY['Scheduled'::text, 'WaitingRoom'::text, 'InConsultation'::text, 'Completed'::text, 'Cancelled'::text])))`
- `medical_appointments_triage_priority_check` (`c`): `CHECK ((triage_priority = ANY (ARRAY['Normal'::text, 'Urgent'::text, 'Emergency'::text])))`

**RLS Policies**

- `medical_appointments_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_medical_appointments_audit`: `CREATE TRIGGER trg_medical_appointments_audit AFTER INSERT OR DELETE OR UPDATE ON public.medical_appointments FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_medical_appointments_trace`: `CREATE TRIGGER trg_medical_appointments_trace BEFORE INSERT OR UPDATE ON public.medical_appointments FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `medical_consultations`

- **RLS Enabled**: `true`
- **Columns**: 24

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `patient_id` | `uuid` | YES | `—` |
| `patient_name` | `text` | NO | `—` |
| `doctor_id` | `uuid` | YES | `—` |
| `doctor_name` | `text` | NO | `—` |
| `appointment_id` | `uuid` | YES | `—` |
| `visit_date` | `date` | NO | `CURRENT_DATE` |
| `vitals` | `jsonb` | NO | `'{}'::jsonb` |
| `chief_complaint` | `text` | YES | `—` |
| `diagnosis` | `text` | YES | `—` |
| `icd10_code` | `text` | YES | `—` |
| `prescription_items` | `jsonb` | NO | `'[]'::jsonb` |
| `medical_acts` | `jsonb` | NO | `'[]'::jsonb` |
| `follow_up_date` | `date` | YES | `—` |
| `notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `medical_consultations_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `medical_consultations_appointment_id_fkey` (`f`): `FOREIGN KEY (appointment_id) REFERENCES medical_appointments(id) ON DELETE SET NULL`
- `medical_consultations_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `medical_consultations_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `medical_consultations_doctor_id_fkey` (`f`): `FOREIGN KEY (doctor_id) REFERENCES medical_staff(id) ON DELETE SET NULL`
- `medical_consultations_patient_id_fkey` (`f`): `FOREIGN KEY (patient_id) REFERENCES medical_patients(id) ON DELETE SET NULL`
- `medical_consultations_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `medical_consultations_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_medical_consultations_audit`: `CREATE TRIGGER trg_medical_consultations_audit AFTER INSERT OR DELETE OR UPDATE ON public.medical_consultations FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_medical_consultations_trace`: `CREATE TRIGGER trg_medical_consultations_trace BEFORE INSERT OR UPDATE ON public.medical_consultations FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `medical_consumables`

- **RLS Enabled**: `true`
- **Columns**: 19

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `sku` | `text` | NO | `—` |
| `name` | `text` | NO | `—` |
| `category` | `text` | NO | `'Consumable'::text` |
| `unit` | `text` | NO | `'Boite'::text` |
| `stock_quantity` | `numeric(12,2)` | NO | `0` |
| `min_stock_alert` | `numeric(12,2)` | NO | `10` |
| `expiry_date` | `date` | YES | `—` |
| `lot_number` | `text` | YES | `—` |
| `unit_cost_dzd` | `numeric(12,2)` | NO | `0` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `medical_consumables_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `medical_consumables_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `medical_consumables_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `medical_consumables_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `medical_consumables_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_medical_consumables_audit`: `CREATE TRIGGER trg_medical_consumables_audit AFTER INSERT OR DELETE OR UPDATE ON public.medical_consumables FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_medical_consumables_trace`: `CREATE TRIGGER trg_medical_consumables_trace BEFORE INSERT OR UPDATE ON public.medical_consumables FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `medical_departments`

- **RLS Enabled**: `true`
- **Columns**: 14

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `name` | `text` | NO | `—` |
| `code` | `text` | YES | `—` |
| `head_doctor_name` | `text` | YES | `—` |
| `room_count` | `integer` | NO | `1` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `medical_departments_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `medical_departments_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `medical_departments_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `medical_departments_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `medical_departments_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_medical_departments_audit`: `CREATE TRIGGER trg_medical_departments_audit AFTER INSERT OR DELETE OR UPDATE ON public.medical_departments FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_medical_departments_trace`: `CREATE TRIGGER trg_medical_departments_trace BEFORE INSERT OR UPDATE ON public.medical_departments FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `medical_invoices`

- **RLS Enabled**: `true`
- **Columns**: 22

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `invoice_number` | `text` | NO | `—` |
| `patient_id` | `uuid` | YES | `—` |
| `patient_name` | `text` | NO | `—` |
| `consultation_id` | `uuid` | YES | `—` |
| `invoice_date` | `date` | NO | `CURRENT_DATE` |
| `items` | `jsonb` | NO | `'[]'::jsonb` |
| `total_amount_dzd` | `numeric(12,2)` | NO | `0` |
| `cnas_coverage_dzd` | `numeric(12,2)` | NO | `0` |
| `patient_due_dzd` | `numeric(12,2)` | NO | `0` |
| `paid_amount_dzd` | `numeric(12,2)` | NO | `0` |
| `payment_method` | `text` | NO | `'Cash'::text` |
| `status` | `text` | NO | `'Unpaid'::text` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `medical_invoices_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `medical_invoices_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `medical_invoices_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `medical_invoices_consultation_id_fkey` (`f`): `FOREIGN KEY (consultation_id) REFERENCES medical_consultations(id) ON DELETE SET NULL`
- `medical_invoices_patient_id_fkey` (`f`): `FOREIGN KEY (patient_id) REFERENCES medical_patients(id) ON DELETE SET NULL`
- `medical_invoices_pkey` (`p`): `PRIMARY KEY (id)`
- `medical_invoices_status_check` (`c`): `CHECK ((status = ANY (ARRAY['Unpaid'::text, 'Partial'::text, 'Paid'::text])))`

**RLS Policies**

- `medical_invoices_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_medical_invoices_audit`: `CREATE TRIGGER trg_medical_invoices_audit AFTER INSERT OR DELETE OR UPDATE ON public.medical_invoices FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_medical_invoices_trace`: `CREATE TRIGGER trg_medical_invoices_trace BEFORE INSERT OR UPDATE ON public.medical_invoices FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `medical_patients`

- **RLS Enabled**: `true`
- **Columns**: 22

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `file_number` | `text` | NO | `—` |
| `full_name` | `text` | NO | `—` |
| `birth_date` | `date` | YES | `—` |
| `gender` | `text` | NO | `'Female'::text` |
| `blood_group` | `text` | YES | `—` |
| `phone` | `text` | YES | `—` |
| `email` | `text` | YES | `—` |
| `chifa_card_number` | `text` | YES | `—` |
| `allergies` | `text` | YES | `—` |
| `chronic_conditions` | `text` | YES | `—` |
| `emergency_contact` | `text` | YES | `—` |
| `notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `medical_patients_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `medical_patients_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `medical_patients_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `medical_patients_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `medical_patients_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_medical_patients_audit`: `CREATE TRIGGER trg_medical_patients_audit AFTER INSERT OR DELETE OR UPDATE ON public.medical_patients FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_medical_patients_trace`: `CREATE TRIGGER trg_medical_patients_trace BEFORE INSERT OR UPDATE ON public.medical_patients FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `medical_staff`

- **RLS Enabled**: `true`
- **Columns**: 15

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `full_name` | `text` | NO | `—` |
| `specialty` | `text` | NO | `—` |
| `cnom_license` | `text` | YES | `—` |
| `consultation_fee_dzd` | `numeric(12,2)` | NO | `2500` |
| `is_active` | `boolean` | NO | `true` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `medical_staff_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `medical_staff_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `medical_staff_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `medical_staff_pkey` (`p`): `PRIMARY KEY (id)`
- `medical_staff_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `medical_staff_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_medical_staff_audit`: `CREATE TRIGGER trg_medical_staff_audit AFTER INSERT OR DELETE OR UPDATE ON public.medical_staff FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_medical_staff_trace`: `CREATE TRIGGER trg_medical_staff_trace BEFORE INSERT OR UPDATE ON public.medical_staff FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `members`

- **RLS Enabled**: `true`
- **Columns**: 25

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | YES | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `full_name` | `text` | NO | `—` |
| `email` | `text` | YES | `—` |
| `phone_number` | `text` | YES | `—` |
| `status` | `integer` | NO | `1` |
| `card_id` | `text` | YES | `—` |
| `profile_image_url` | `text` | YES | `—` |
| `start_date` | `timestamp with time zone` | NO | `now()` |
| `expiration_date` | `timestamp with time zone` | YES | `—` |
| `membership_plan_id` | `uuid` | YES | `—` |
| `gender` | `integer` | NO | `0` |
| `remaining_sessions` | `integer` | NO | `0` |
| `notes` | `text` | YES | `—` |
| `emergency_contact_name` | `text` | YES | `—` |
| `emergency_contact_phone` | `text` | YES | `—` |
| `segment_data_json` | `text` | YES | `'{}'::text` |
| `is_deleted` | `boolean` | NO | `false` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `facility_id` | `uuid` | YES | `branch_id` |
| `tenant_id` | `uuid` | YES | `account_id` |
| `registered_by_staff_id` | `uuid` | YES | `—` |

**Constraints**

- `members_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `members_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `members_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `members_pkey` (`p`): `PRIMARY KEY (id)`
- `members_registered_by_staff_id_fkey` (`f`): `FOREIGN KEY (registered_by_staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `Tenant isolation for members` (**ALL**, roles: `public`)
  - USING: `(account_id = get_auth_account_id())`
  - WITH CHECK: `(account_id = get_auth_account_id())`

**Triggers**

- `trg_members_resolve_hierarchy`: `CREATE TRIGGER trg_members_resolve_hierarchy BEFORE INSERT OR UPDATE ON public.members FOR EACH ROW EXECUTE FUNCTION fn_sync_resolve_branch_hierarchy()`

---

### Table: `members_directory`

- **RLS Enabled**: `true`
- **Columns**: 12

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `local_member_id` | `text` | NO | `—` |
| `full_name` | `text` | NO | `—` |
| `rfid_tag` | `text` | YES | `—` |
| `barcode` | `text` | YES | `—` |
| `phone` | `text` | YES | `—` |
| `is_active` | `boolean` | NO | `true` |
| `synced_at` | `timestamp with time zone` | NO | `now()` |
| `business_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |

**Constraints**

- `fk_md_account` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `fk_md_branch` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `members_directory_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `members_directory_pkey` (`p`): `PRIMARY KEY (id)`
- `members_directory_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`
- `uq_md_local_id` (`u`): `UNIQUE (account_id, branch_id, local_member_id)`

**RLS Policies**

- `md_tenant_all` (**ALL**, roles: `authenticated`)
  - USING: `(account_id = get_auth_account_id())`
  - WITH CHECK: `(account_id = get_auth_account_id())`

---

### Table: `mfg_batches`

- **RLS Enabled**: `true`
- **Columns**: 17

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `lot_number` | `text` | NO | `—` |
| `order_id` | `uuid` | YES | `—` |
| `product_name` | `text` | NO | `—` |
| `quantity` | `numeric(12,2)` | NO | `0` |
| `produced_date` | `date` | NO | `CURRENT_DATE` |
| `expiry_date` | `date` | YES | `—` |
| `qc_status` | `text` | NO | `'Approved'::text` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `mfg_batches_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `mfg_batches_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `mfg_batches_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `mfg_batches_order_id_fkey` (`f`): `FOREIGN KEY (order_id) REFERENCES mfg_orders(id) ON DELETE SET NULL`
- `mfg_batches_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `mfg_batches_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_mfg_batches_audit`: `CREATE TRIGGER trg_mfg_batches_audit AFTER INSERT OR DELETE OR UPDATE ON public.mfg_batches FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_mfg_batches_trace`: `CREATE TRIGGER trg_mfg_batches_trace BEFORE INSERT OR UPDATE ON public.mfg_batches FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `mfg_bom_ingredients`

- **RLS Enabled**: `true`
- **Columns**: 16

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `bom_id` | `uuid` | NO | `—` |
| `material_id` | `uuid` | YES | `—` |
| `material_name` | `text` | NO | `—` |
| `quantity_per_batch` | `numeric(12,3)` | NO | `1` |
| `unit` | `text` | NO | `'kg'::text` |
| `scrap_factor_percent` | `numeric(5,2)` | NO | `0` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `mfg_bom_ingredients_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `mfg_bom_ingredients_bom_id_fkey` (`f`): `FOREIGN KEY (bom_id) REFERENCES mfg_bom_recipes(id) ON DELETE CASCADE`
- `mfg_bom_ingredients_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `mfg_bom_ingredients_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `mfg_bom_ingredients_material_id_fkey` (`f`): `FOREIGN KEY (material_id) REFERENCES mfg_raw_materials(id) ON DELETE SET NULL`
- `mfg_bom_ingredients_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `mfg_bom_ingredients_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_mfg_bom_ingredients_audit`: `CREATE TRIGGER trg_mfg_bom_ingredients_audit AFTER INSERT OR DELETE OR UPDATE ON public.mfg_bom_ingredients FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_mfg_bom_ingredients_trace`: `CREATE TRIGGER trg_mfg_bom_ingredients_trace BEFORE INSERT OR UPDATE ON public.mfg_bom_ingredients FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `mfg_bom_recipes`

- **RLS Enabled**: `true`
- **Columns**: 18

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `code` | `text` | NO | `—` |
| `finished_product_name` | `text` | NO | `—` |
| `output_unit` | `text` | NO | `'U'::text` |
| `batch_size` | `numeric(12,2)` | NO | `1` |
| `estimated_unit_cost_dzd` | `numeric(12,2)` | NO | `0` |
| `standard_cycle_minutes` | `integer` | NO | `30` |
| `version` | `text` | NO | `'v1.0'::text` |
| `is_active` | `boolean` | NO | `true` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `mfg_bom_recipes_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `mfg_bom_recipes_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `mfg_bom_recipes_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `mfg_bom_recipes_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `mfg_bom_recipes_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_mfg_bom_recipes_audit`: `CREATE TRIGGER trg_mfg_bom_recipes_audit AFTER INSERT OR DELETE OR UPDATE ON public.mfg_bom_recipes FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_mfg_bom_recipes_trace`: `CREATE TRIGGER trg_mfg_bom_recipes_trace BEFORE INSERT OR UPDATE ON public.mfg_bom_recipes FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `mfg_material_vouchers`

- **RLS Enabled**: `true`
- **Columns**: 18

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `voucher_number` | `text` | NO | `—` |
| `order_id` | `uuid` | YES | `—` |
| `material_id` | `uuid` | YES | `—` |
| `material_name` | `text` | NO | `—` |
| `voucher_type` | `text` | NO | `—` |
| `quantity` | `numeric(14,3)` | NO | `0` |
| `operator_name` | `text` | YES | `—` |
| `notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `mfg_material_vouchers_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `mfg_material_vouchers_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `mfg_material_vouchers_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `mfg_material_vouchers_material_id_fkey` (`f`): `FOREIGN KEY (material_id) REFERENCES mfg_raw_materials(id) ON DELETE SET NULL`
- `mfg_material_vouchers_order_id_fkey` (`f`): `FOREIGN KEY (order_id) REFERENCES mfg_orders(id) ON DELETE SET NULL`
- `mfg_material_vouchers_pkey` (`p`): `PRIMARY KEY (id)`
- `mfg_material_vouchers_voucher_type_check` (`c`): `CHECK ((voucher_type = ANY (ARRAY['consumption'::text, 'return'::text, 'restock'::text])))`

**RLS Policies**

- `mfg_material_vouchers_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_mfg_material_vouchers_audit`: `CREATE TRIGGER trg_mfg_material_vouchers_audit AFTER INSERT OR DELETE OR UPDATE ON public.mfg_material_vouchers FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_mfg_material_vouchers_trace`: `CREATE TRIGGER trg_mfg_material_vouchers_trace BEFORE INSERT OR UPDATE ON public.mfg_material_vouchers FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `mfg_orders`

- **RLS Enabled**: `true`
- **Columns**: 21

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `of_number` | `text` | NO | `—` |
| `bom_id` | `uuid` | YES | `—` |
| `product_name` | `text` | NO | `—` |
| `target_quantity` | `numeric(12,2)` | NO | `1` |
| `produced_quantity` | `numeric(12,2)` | NO | `0` |
| `scrap_quantity` | `numeric(12,2)` | NO | `0` |
| `priority` | `text` | NO | `'Normal'::text` |
| `status` | `text` | NO | `'Planned'::text` |
| `due_date` | `date` | YES | `—` |
| `workstation_name` | `text` | YES | `—` |
| `notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `mfg_orders_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `mfg_orders_bom_id_fkey` (`f`): `FOREIGN KEY (bom_id) REFERENCES mfg_bom_recipes(id) ON DELETE SET NULL`
- `mfg_orders_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `mfg_orders_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `mfg_orders_pkey` (`p`): `PRIMARY KEY (id)`
- `mfg_orders_priority_check` (`c`): `CHECK ((priority = ANY (ARRAY['Low'::text, 'Normal'::text, 'High'::text, 'Urgent'::text])))`
- `mfg_orders_status_check` (`c`): `CHECK ((status = ANY (ARRAY['Planned'::text, 'Released'::text, 'InProgress'::text, 'QualityHold'::text, 'Completed'::text, 'Cancelled'::text])))`

**RLS Policies**

- `mfg_orders_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_mfg_orders_audit`: `CREATE TRIGGER trg_mfg_orders_audit AFTER INSERT OR DELETE OR UPDATE ON public.mfg_orders FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_mfg_orders_trace`: `CREATE TRIGGER trg_mfg_orders_trace BEFORE INSERT OR UPDATE ON public.mfg_orders FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `mfg_qc_inspections`

- **RLS Enabled**: `true`
- **Columns**: 19

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `order_id` | `uuid` | YES | `—` |
| `of_number` | `text` | NO | `—` |
| `inspector_name` | `text` | NO | `—` |
| `sample_size` | `integer` | NO | `10` |
| `defects_found` | `integer` | NO | `0` |
| `result` | `text` | NO | `'Pass'::text` |
| `checklist` | `jsonb` | NO | `'[]'::jsonb` |
| `notes` | `text` | YES | `—` |
| `inspected_at` | `timestamp with time zone` | NO | `now()` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `mfg_qc_inspections_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `mfg_qc_inspections_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `mfg_qc_inspections_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `mfg_qc_inspections_order_id_fkey` (`f`): `FOREIGN KEY (order_id) REFERENCES mfg_orders(id) ON DELETE SET NULL`
- `mfg_qc_inspections_pkey` (`p`): `PRIMARY KEY (id)`
- `mfg_qc_inspections_result_check` (`c`): `CHECK ((result = ANY (ARRAY['Pass'::text, 'Conditional'::text, 'Fail'::text])))`

**RLS Policies**

- `mfg_qc_inspections_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_mfg_qc_inspections_audit`: `CREATE TRIGGER trg_mfg_qc_inspections_audit AFTER INSERT OR DELETE OR UPDATE ON public.mfg_qc_inspections FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_mfg_qc_inspections_trace`: `CREATE TRIGGER trg_mfg_qc_inspections_trace BEFORE INSERT OR UPDATE ON public.mfg_qc_inspections FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `mfg_raw_materials`

- **RLS Enabled**: `true`
- **Columns**: 17

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `sku` | `text` | NO | `—` |
| `name` | `text` | NO | `—` |
| `unit` | `text` | NO | `'kg'::text` |
| `stock_quantity` | `numeric(14,3)` | NO | `0` |
| `min_stock_alert` | `numeric(14,3)` | NO | `20` |
| `unit_cost_dzd` | `numeric(12,2)` | NO | `0` |
| `supplier_name` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `mfg_raw_materials_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `mfg_raw_materials_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `mfg_raw_materials_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `mfg_raw_materials_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `mfg_raw_materials_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_mfg_raw_materials_audit`: `CREATE TRIGGER trg_mfg_raw_materials_audit AFTER INSERT OR DELETE OR UPDATE ON public.mfg_raw_materials FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_mfg_raw_materials_trace`: `CREATE TRIGGER trg_mfg_raw_materials_trace BEFORE INSERT OR UPDATE ON public.mfg_raw_materials FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `mfg_staff`

- **RLS Enabled**: `true`
- **Columns**: 14

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `full_name` | `text` | NO | `—` |
| `role` | `text` | NO | `'Opérateur'::text` |
| `shift` | `text` | NO | `'Matin'::text` |
| `is_active` | `boolean` | NO | `true` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `mfg_staff_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `mfg_staff_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `mfg_staff_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `mfg_staff_pkey` (`p`): `PRIMARY KEY (id)`
- `mfg_staff_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `mfg_staff_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_mfg_staff_audit`: `CREATE TRIGGER trg_mfg_staff_audit AFTER INSERT OR DELETE OR UPDATE ON public.mfg_staff FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_mfg_staff_trace`: `CREATE TRIGGER trg_mfg_staff_trace BEFORE INSERT OR UPDATE ON public.mfg_staff FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `mfg_workstation_logs`

- **RLS Enabled**: `true`
- **Columns**: 19

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `workstation_id` | `uuid` | YES | `—` |
| `order_id` | `uuid` | YES | `—` |
| `operator_name` | `text` | NO | `—` |
| `started_at` | `timestamp with time zone` | NO | `now()` |
| `ended_at` | `timestamp with time zone` | YES | `—` |
| `good_units` | `numeric(12,2)` | NO | `0` |
| `scrap_units` | `numeric(12,2)` | NO | `0` |
| `downtime_minutes` | `integer` | NO | `0` |
| `notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `mfg_workstation_logs_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `mfg_workstation_logs_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `mfg_workstation_logs_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `mfg_workstation_logs_order_id_fkey` (`f`): `FOREIGN KEY (order_id) REFERENCES mfg_orders(id) ON DELETE SET NULL`
- `mfg_workstation_logs_pkey` (`p`): `PRIMARY KEY (id)`
- `mfg_workstation_logs_workstation_id_fkey` (`f`): `FOREIGN KEY (workstation_id) REFERENCES mfg_workstations(id) ON DELETE SET NULL`

**RLS Policies**

- `mfg_workstation_logs_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_mfg_workstation_logs_audit`: `CREATE TRIGGER trg_mfg_workstation_logs_audit AFTER INSERT OR DELETE OR UPDATE ON public.mfg_workstation_logs FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_mfg_workstation_logs_trace`: `CREATE TRIGGER trg_mfg_workstation_logs_trace BEFORE INSERT OR UPDATE ON public.mfg_workstation_logs FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `mfg_workstations`

- **RLS Enabled**: `true`
- **Columns**: 16

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `code` | `text` | NO | `—` |
| `name` | `text` | NO | `—` |
| `department` | `text` | NO | `'Assemblage'::text` |
| `hourly_cost_dzd` | `numeric(12,2)` | NO | `1500` |
| `status` | `text` | NO | `'Idle'::text` |
| `current_order_code` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `mfg_workstations_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `mfg_workstations_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `mfg_workstations_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `mfg_workstations_pkey` (`p`): `PRIMARY KEY (id)`
- `mfg_workstations_status_check` (`c`): `CHECK ((status = ANY (ARRAY['Idle'::text, 'Running'::text, 'Setup'::text, 'Maintenance'::text])))`

**RLS Policies**

- `mfg_workstations_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_mfg_workstations_audit`: `CREATE TRIGGER trg_mfg_workstations_audit AFTER INSERT OR DELETE OR UPDATE ON public.mfg_workstations FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_mfg_workstations_trace`: `CREATE TRIGGER trg_mfg_workstations_trace BEFORE INSERT OR UPDATE ON public.mfg_workstations FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `modules`

- **RLS Enabled**: `true`
- **Columns**: 8

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `key` | `text` | NO | `—` |
| `display_name` | `text` | NO | `—` |
| `icon` | `text` | NO | `'📦'::text` |
| `description` | `text` | YES | `—` |
| `is_core` | `boolean` | NO | `false` |
| `sort_order` | `integer` | NO | `0` |
| `created_at` | `timestamp with time zone` | NO | `now()` |

**Constraints**

- `modules_key_key` (`u`): `UNIQUE (key)`
- `modules_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `modules_public_read` (**SELECT**, roles: `anon, authenticated`)
  - USING: `true`

---

### Table: `payroll_records`

- **RLS Enabled**: `true`
- **Columns**: 17

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | YES | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | NO | `—` |
| `amount` | `numeric(12,2)` | NO | `0.00` |
| `base_salary` | `numeric(12,2)` | NO | `0.00` |
| `absence_count` | `integer` | NO | `0` |
| `absence_deduction` | `numeric(12,2)` | NO | `0.00` |
| `pay_period_start` | `timestamp with time zone` | NO | `—` |
| `pay_period_end` | `timestamp with time zone` | NO | `—` |
| `payment_method` | `text` | NO | `'Cash'::text` |
| `is_paid` | `boolean` | NO | `true` |
| `paid_at` | `timestamp with time zone` | NO | `now()` |
| `notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |

**Constraints**

- `payroll_records_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `payroll_records_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `payroll_records_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `payroll_records_pkey` (`p`): `PRIMARY KEY (id)`
- `payroll_records_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE`

**RLS Policies**

- `Tenant isolation for payroll_records` (**ALL**, roles: `public`)
  - USING: `(account_id = get_auth_account_id())`
  - WITH CHECK: `(account_id = get_auth_account_id())`

**Triggers**

- `trg_payroll_resolve_hierarchy`: `CREATE TRIGGER trg_payroll_resolve_hierarchy BEFORE INSERT OR UPDATE ON public.payroll_records FOR EACH ROW EXECUTE FUNCTION fn_sync_resolve_branch_hierarchy()`

---

### Table: `pm_attendances`

- **RLS Enabled**: `true`
- **Columns**: 26

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `mission_id` | `uuid` | NO | `—` |
| `talent_id` | `uuid` | NO | `—` |
| `talent_name` | `text` | NO | `—` |
| `talent_photo` | `text` | YES | `—` |
| `date` | `date` | NO | `CURRENT_DATE` |
| `check_in_time` | `timestamp with time zone` | YES | `—` |
| `status` | `text` | NO | `'present'::text` |
| `minutes_late` | `integer` | YES | `0` |
| `replacement_for_talent_id` | `uuid` | YES | `—` |
| `replacement_talent_name` | `text` | YES | `—` |
| `shift_rating` | `integer` | NO | `5` |
| `day_rate_dzd` | `numeric` | NO | `3500` |
| `gross_payable_dzd` | `numeric` | NO | `3500` |
| `is_locked` | `boolean` | NO | `false` |
| `locked_at` | `timestamp with time zone` | YES | `—` |
| `supervisor_notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `account_id` | `uuid` | YES | `—` |
| `business_id` | `uuid` | YES | `—` |
| `branch_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `pm_attendances_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `pm_attendances_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `pm_attendances_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `pm_attendances_mission_id_fkey` (`f`): `FOREIGN KEY (mission_id) REFERENCES pm_missions(id) ON DELETE CASCADE`
- `pm_attendances_pkey` (`p`): `PRIMARY KEY (id)`
- `pm_attendances_replacement_for_talent_id_fkey` (`f`): `FOREIGN KEY (replacement_for_talent_id) REFERENCES pm_talents(id)`
- `pm_attendances_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`
- `pm_attendances_talent_id_fkey` (`f`): `FOREIGN KEY (talent_id) REFERENCES pm_talents(id) ON DELETE CASCADE`

**RLS Policies**

- `pm_attendances_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_pm_attendances_audit`: `CREATE TRIGGER trg_pm_attendances_audit AFTER INSERT OR DELETE OR UPDATE ON public.pm_attendances FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_pm_attendances_trace`: `CREATE TRIGGER trg_pm_attendances_trace BEFORE INSERT OR UPDATE ON public.pm_attendances FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `pm_bat_deliverables`

- **RLS Enabled**: `true`
- **Columns**: 28

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `project_id` | `uuid` | NO | `—` |
| `project_title` | `text` | NO | `—` |
| `print_order_id` | `uuid` | YES | `—` |
| `title` | `text` | NO | `—` |
| `file_format` | `text` | NO | `'pdf'::text` |
| `color_space` | `text` | NO | `'CMJN'::text` |
| `resolution_dpi` | `integer` | NO | `300` |
| `bleed_mm` | `numeric` | NO | `3` |
| `has_bleed_included` | `boolean` | NO | `true` |
| `version` | `integer` | NO | `1` |
| `version_code` | `text` | NO | `'v1'::text` |
| `preview_url` | `text` | NO | `—` |
| `master_source_url` | `text` | YES | `—` |
| `file_size_bytes` | `bigint` | NO | `0` |
| `uploaded_by_creative_id` | `text` | YES | `—` |
| `uploaded_by_creative_name` | `text` | YES | `—` |
| `approval_status` | `text` | NO | `'pending_review'::text` |
| `revision_comments` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `account_id` | `uuid` | YES | `—` |
| `business_id` | `uuid` | YES | `—` |
| `branch_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `pm_bat_deliverables_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `pm_bat_deliverables_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `pm_bat_deliverables_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `pm_bat_deliverables_pkey` (`p`): `PRIMARY KEY (id)`
- `pm_bat_deliverables_print_order_id_fkey` (`f`): `FOREIGN KEY (print_order_id) REFERENCES pm_print_orders(id) ON DELETE SET NULL`
- `pm_bat_deliverables_project_id_fkey` (`f`): `FOREIGN KEY (project_id) REFERENCES pm_projects(id) ON DELETE CASCADE`
- `pm_bat_deliverables_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `pm_bat_deliverables_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_pm_bat_deliverables_audit`: `CREATE TRIGGER trg_pm_bat_deliverables_audit AFTER INSERT OR DELETE OR UPDATE ON public.pm_bat_deliverables FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_pm_bat_deliverables_trace`: `CREATE TRIGGER trg_pm_bat_deliverables_trace BEFORE INSERT OR UPDATE ON public.pm_bat_deliverables FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `pm_ccp_slips`

- **RLS Enabled**: `true`
- **Columns**: 22

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `batch_id` | `uuid` | NO | `—` |
| `talent_id` | `uuid` | NO | `—` |
| `beneficiary_name` | `text` | NO | `—` |
| `ccp_number` | `text` | NO | `—` |
| `ccp_key` | `text` | NO | `—` |
| `wilaya_name` | `text` | NO | `—` |
| `amount_dzd` | `numeric` | NO | `—` |
| `amount_in_words_fr` | `text` | NO | `—` |
| `amount_in_words_ar` | `text` | NO | `—` |
| `transaction_reference` | `text` | NO | `—` |
| `is_printed` | `boolean` | NO | `false` |
| `printed_at` | `timestamp with time zone` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `account_id` | `uuid` | YES | `—` |
| `business_id` | `uuid` | YES | `—` |
| `branch_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `pm_ccp_slips_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `pm_ccp_slips_batch_id_fkey` (`f`): `FOREIGN KEY (batch_id) REFERENCES pm_payroll_batches(id) ON DELETE CASCADE`
- `pm_ccp_slips_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `pm_ccp_slips_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `pm_ccp_slips_pkey` (`p`): `PRIMARY KEY (id)`
- `pm_ccp_slips_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`
- `pm_ccp_slips_talent_id_fkey` (`f`): `FOREIGN KEY (talent_id) REFERENCES pm_talents(id) ON DELETE CASCADE`

**RLS Policies**

- `pm_ccp_slips_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_pm_ccp_slips_audit`: `CREATE TRIGGER trg_pm_ccp_slips_audit AFTER INSERT OR DELETE OR UPDATE ON public.pm_ccp_slips FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_pm_ccp_slips_trace`: `CREATE TRIGGER trg_pm_ccp_slips_trace BEFORE INSERT OR UPDATE ON public.pm_ccp_slips FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `pm_clients`

- **RLS Enabled**: `true`
- **Columns**: 18

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `name` | `text` | NO | `—` |
| `logo_url` | `text` | YES | `—` |
| `contact_person` | `text` | NO | `—` |
| `email` | `text` | NO | `—` |
| `phone` | `text` | NO | `—` |
| `wilaya` | `text` | NO | `'16 - Alger'::text` |
| `address` | `text` | YES | `—` |
| `is_active` | `boolean` | NO | `true` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `account_id` | `uuid` | YES | `—` |
| `business_id` | `uuid` | YES | `—` |
| `branch_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `pm_clients_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `pm_clients_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `pm_clients_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `pm_clients_pkey` (`p`): `PRIMARY KEY (id)`
- `pm_clients_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `pm_clients_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_pm_clients_audit`: `CREATE TRIGGER trg_pm_clients_audit AFTER INSERT OR DELETE OR UPDATE ON public.pm_clients FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_pm_clients_trace`: `CREATE TRIGGER trg_pm_clients_trace BEFORE INSERT OR UPDATE ON public.pm_clients FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `pm_collateral_catalog`

- **RLS Enabled**: `true`
- **Columns**: 18

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `sku` | `text` | NO | `—` |
| `title` | `text` | NO | `—` |
| `category` | `text` | NO | `—` |
| `dimensions` | `text` | NO | `—` |
| `material` | `text` | NO | `—` |
| `unit_cost_dzd` | `numeric` | NO | `0` |
| `image_url` | `text` | YES | `—` |
| `is_customizable` | `boolean` | NO | `true` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `account_id` | `uuid` | YES | `—` |
| `business_id` | `uuid` | YES | `—` |
| `branch_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `pm_collateral_catalog_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `pm_collateral_catalog_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `pm_collateral_catalog_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `pm_collateral_catalog_pkey` (`p`): `PRIMARY KEY (id)`
- `pm_collateral_catalog_sku_key` (`u`): `UNIQUE (sku)`
- `pm_collateral_catalog_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `pm_collateral_catalog_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((deleted_at IS NULL) AND ((branch_id IS NULL) OR ((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_pm_collateral_catalog_audit`: `CREATE TRIGGER trg_pm_collateral_catalog_audit AFTER INSERT OR DELETE OR UPDATE ON public.pm_collateral_catalog FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_pm_collateral_catalog_trace`: `CREATE TRIGGER trg_pm_collateral_catalog_trace BEFORE INSERT OR UPDATE ON public.pm_collateral_catalog FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `pm_equipment_stock`

- **RLS Enabled**: `true`
- **Columns**: 20

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `asset_code` | `text` | NO | `—` |
| `title` | `text` | NO | `—` |
| `category` | `text` | NO | `—` |
| `acquisition_cost_dzd` | `numeric` | NO | `0` |
| `current_status` | `text` | NO | `'in_stock'::text` |
| `current_custodian_id` | `text` | YES | `—` |
| `current_custodian_name` | `text` | YES | `—` |
| `assigned_mission_id` | `uuid` | YES | `—` |
| `condition_report` | `text` | NO | `'good'::text` |
| `qr_label_code` | `text` | NO | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `account_id` | `uuid` | YES | `—` |
| `business_id` | `uuid` | YES | `—` |
| `branch_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `pm_equipment_stock_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `pm_equipment_stock_asset_code_key` (`u`): `UNIQUE (asset_code)`
- `pm_equipment_stock_assigned_mission_id_fkey` (`f`): `FOREIGN KEY (assigned_mission_id) REFERENCES pm_missions(id) ON DELETE SET NULL`
- `pm_equipment_stock_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `pm_equipment_stock_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `pm_equipment_stock_pkey` (`p`): `PRIMARY KEY (id)`
- `pm_equipment_stock_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `pm_equipment_stock_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_pm_equipment_stock_audit`: `CREATE TRIGGER trg_pm_equipment_stock_audit AFTER INSERT OR DELETE OR UPDATE ON public.pm_equipment_stock FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_pm_equipment_stock_trace`: `CREATE TRIGGER trg_pm_equipment_stock_trace BEFORE INSERT OR UPDATE ON public.pm_equipment_stock FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `pm_expenses`

- **RLS Enabled**: `true`
- **Columns**: 27

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `project_id` | `uuid` | NO | `—` |
| `project_title` | `text` | NO | `—` |
| `mission_id` | `uuid` | YES | `—` |
| `mission_code` | `text` | YES | `—` |
| `title` | `text` | NO | `—` |
| `category` | `text` | NO | `—` |
| `amount_dzd` | `numeric` | NO | `—` |
| `declared_by_user_id` | `text` | YES | `—` |
| `declared_by_user_name` | `text` | NO | `—` |
| `declared_by_role` | `text` | NO | `—` |
| `receipt_photo_url` | `text` | YES | `—` |
| `has_fiscal_invoice` | `boolean` | NO | `false` |
| `fiscal_nif` | `text` | YES | `—` |
| `status` | `text` | NO | `'pending_direction_approval'::text` |
| `direction_approved_at` | `timestamp with time zone` | YES | `—` |
| `direction_notes` | `text` | YES | `—` |
| `is_equipment_auto_created` | `boolean` | NO | `false` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `account_id` | `uuid` | YES | `—` |
| `business_id` | `uuid` | YES | `—` |
| `branch_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `pm_expenses_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `pm_expenses_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `pm_expenses_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `pm_expenses_mission_id_fkey` (`f`): `FOREIGN KEY (mission_id) REFERENCES pm_missions(id) ON DELETE SET NULL`
- `pm_expenses_pkey` (`p`): `PRIMARY KEY (id)`
- `pm_expenses_project_id_fkey` (`f`): `FOREIGN KEY (project_id) REFERENCES pm_projects(id) ON DELETE CASCADE`
- `pm_expenses_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `pm_expenses_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_pm_expenses_audit`: `CREATE TRIGGER trg_pm_expenses_audit AFTER INSERT OR DELETE OR UPDATE ON public.pm_expenses FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_pm_expenses_trace`: `CREATE TRIGGER trg_pm_expenses_trace BEFORE INSERT OR UPDATE ON public.pm_expenses FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `pm_milestones`

- **RLS Enabled**: `true`
- **Columns**: 17

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `project_id` | `uuid` | NO | `—` |
| `title` | `text` | NO | `—` |
| `phase` | `text` | NO | `—` |
| `target_date` | `date` | NO | `—` |
| `completed_at` | `timestamp with time zone` | YES | `—` |
| `is_completed` | `boolean` | NO | `false` |
| `assigned_role` | `text` | NO | `'chef_projet'::text` |
| `account_id` | `uuid` | YES | `—` |
| `business_id` | `uuid` | YES | `—` |
| `branch_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `pm_milestones_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `pm_milestones_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `pm_milestones_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `pm_milestones_pkey` (`p`): `PRIMARY KEY (id)`
- `pm_milestones_project_id_fkey` (`f`): `FOREIGN KEY (project_id) REFERENCES pm_projects(id) ON DELETE CASCADE`
- `pm_milestones_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `pm_milestones_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_pm_milestones_audit`: `CREATE TRIGGER trg_pm_milestones_audit AFTER INSERT OR DELETE OR UPDATE ON public.pm_milestones FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_pm_milestones_trace`: `CREATE TRIGGER trg_pm_milestones_trace BEFORE INSERT OR UPDATE ON public.pm_milestones FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `pm_mission_staff`

- **RLS Enabled**: `true`
- **Columns**: 18

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `mission_id` | `uuid` | NO | `—` |
| `talent_id` | `uuid` | NO | `—` |
| `talent_name` | `text` | NO | `—` |
| `talent_photo` | `text` | YES | `—` |
| `phone` | `text` | NO | `—` |
| `day_rate_dzd` | `numeric` | NO | `3500` |
| `assigned_role_title` | `text` | NO | `'Animator'::text` |
| `invitation_status` | `text` | NO | `'confirmed'::text` |
| `account_id` | `uuid` | YES | `—` |
| `business_id` | `uuid` | YES | `—` |
| `branch_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `pm_mission_staff_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `pm_mission_staff_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `pm_mission_staff_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `pm_mission_staff_mission_id_fkey` (`f`): `FOREIGN KEY (mission_id) REFERENCES pm_missions(id) ON DELETE CASCADE`
- `pm_mission_staff_pkey` (`p`): `PRIMARY KEY (id)`
- `pm_mission_staff_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`
- `pm_mission_staff_talent_id_fkey` (`f`): `FOREIGN KEY (talent_id) REFERENCES pm_talents(id) ON DELETE CASCADE`

**RLS Policies**

- `pm_mission_staff_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_pm_mission_staff_audit`: `CREATE TRIGGER trg_pm_mission_staff_audit AFTER INSERT OR DELETE OR UPDATE ON public.pm_mission_staff FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_pm_mission_staff_trace`: `CREATE TRIGGER trg_pm_mission_staff_trace BEFORE INSERT OR UPDATE ON public.pm_mission_staff FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `pm_missions`

- **RLS Enabled**: `true`
- **Columns**: 28

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `project_id` | `uuid` | NO | `—` |
| `project_title` | `text` | NO | `—` |
| `client_name` | `text` | NO | `—` |
| `code` | `text` | NO | `—` |
| `title` | `text` | NO | `—` |
| `activation_type` | `text` | NO | `'GMS_InStore'::text` |
| `venue_name` | `text` | NO | `—` |
| `address` | `text` | NO | `—` |
| `wilaya_code` | `text` | NO | `'16'::text` |
| `wilaya_name` | `text` | NO | `'Alger'::text` |
| `start_date` | `date` | NO | `—` |
| `end_date` | `date` | NO | `—` |
| `daily_start_hour` | `text` | NO | `'09:00'::text` |
| `daily_end_hour` | `text` | NO | `'18:00'::text` |
| `supervisor_id` | `text` | YES | `—` |
| `supervisor_name` | `text` | YES | `—` |
| `required_staff_count` | `integer` | NO | `4` |
| `status` | `text` | NO | `'upcoming'::text` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `account_id` | `uuid` | YES | `—` |
| `business_id` | `uuid` | YES | `—` |
| `branch_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `pm_missions_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `pm_missions_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `pm_missions_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `pm_missions_pkey` (`p`): `PRIMARY KEY (id)`
- `pm_missions_project_id_fkey` (`f`): `FOREIGN KEY (project_id) REFERENCES pm_projects(id) ON DELETE CASCADE`
- `pm_missions_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `pm_missions_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_pm_missions_audit`: `CREATE TRIGGER trg_pm_missions_audit AFTER INSERT OR DELETE OR UPDATE ON public.pm_missions FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_pm_missions_trace`: `CREATE TRIGGER trg_pm_missions_trace BEFORE INSERT OR UPDATE ON public.pm_missions FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `pm_payroll_batches`

- **RLS Enabled**: `true`
- **Columns**: 21

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `project_id` | `uuid` | NO | `—` |
| `project_title` | `text` | NO | `—` |
| `mission_id` | `uuid` | NO | `—` |
| `mission_code` | `text` | NO | `—` |
| `batch_number` | `text` | NO | `—` |
| `total_beneficiaries` | `integer` | NO | `0` |
| `total_amount_dzd` | `numeric` | NO | `0` |
| `status` | `text` | NO | `'pending_direction_approval'::text` |
| `direction_approved_at` | `timestamp with time zone` | YES | `—` |
| `ccp_generated_at` | `timestamp with time zone` | YES | `—` |
| `disbursed_at` | `timestamp with time zone` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `account_id` | `uuid` | YES | `—` |
| `business_id` | `uuid` | YES | `—` |
| `branch_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `pm_payroll_batches_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `pm_payroll_batches_batch_number_key` (`u`): `UNIQUE (batch_number)`
- `pm_payroll_batches_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `pm_payroll_batches_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `pm_payroll_batches_mission_id_fkey` (`f`): `FOREIGN KEY (mission_id) REFERENCES pm_missions(id) ON DELETE CASCADE`
- `pm_payroll_batches_pkey` (`p`): `PRIMARY KEY (id)`
- `pm_payroll_batches_project_id_fkey` (`f`): `FOREIGN KEY (project_id) REFERENCES pm_projects(id) ON DELETE CASCADE`
- `pm_payroll_batches_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `pm_payroll_batches_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_pm_payroll_batches_audit`: `CREATE TRIGGER trg_pm_payroll_batches_audit AFTER INSERT OR DELETE OR UPDATE ON public.pm_payroll_batches FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_pm_payroll_batches_trace`: `CREATE TRIGGER trg_pm_payroll_batches_trace BEFORE INSERT OR UPDATE ON public.pm_payroll_batches FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `pm_print_orders`

- **RLS Enabled**: `true`
- **Columns**: 16

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `project_id` | `uuid` | NO | `—` |
| `project_title` | `text` | NO | `—` |
| `order_number` | `text` | NO | `—` |
| `items` | `jsonb` | NO | `'[]'::jsonb` |
| `total_cost_dzd` | `numeric` | NO | `0` |
| `status` | `text` | NO | `'sent_to_crea'::text` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `account_id` | `uuid` | YES | `—` |
| `business_id` | `uuid` | YES | `—` |
| `branch_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `pm_print_orders_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `pm_print_orders_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `pm_print_orders_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `pm_print_orders_order_number_key` (`u`): `UNIQUE (order_number)`
- `pm_print_orders_pkey` (`p`): `PRIMARY KEY (id)`
- `pm_print_orders_project_id_fkey` (`f`): `FOREIGN KEY (project_id) REFERENCES pm_projects(id) ON DELETE CASCADE`
- `pm_print_orders_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `pm_print_orders_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_pm_print_orders_audit`: `CREATE TRIGGER trg_pm_print_orders_audit AFTER INSERT OR DELETE OR UPDATE ON public.pm_print_orders FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_pm_print_orders_trace`: `CREATE TRIGGER trg_pm_print_orders_trace BEFORE INSERT OR UPDATE ON public.pm_print_orders FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `pm_projects`

- **RLS Enabled**: `true`
- **Columns**: 27

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `client_id` | `uuid` | YES | `—` |
| `client_name` | `text` | NO | `—` |
| `title` | `text` | NO | `—` |
| `scope_of_work` | `text` | NO | `—` |
| `budget_cap_dzd` | `numeric` | NO | `0` |
| `max_field_expenses_dzd` | `numeric` | NO | `0` |
| `target_gross_margin_percent` | `numeric` | NO | `25` |
| `start_date` | `date` | NO | `—` |
| `end_date` | `date` | NO | `—` |
| `kv_deadline` | `date` | YES | `—` |
| `print_deadline` | `date` | YES | `—` |
| `execution_start_date` | `date` | YES | `—` |
| `project_manager_id` | `text` | YES | `—` |
| `project_manager_name` | `text` | YES | `—` |
| `lead_creative_id` | `text` | YES | `—` |
| `lead_creative_name` | `text` | YES | `—` |
| `status` | `text` | NO | `'framing'::text` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `account_id` | `uuid` | YES | `—` |
| `business_id` | `uuid` | YES | `—` |
| `branch_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `pm_projects_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `pm_projects_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `pm_projects_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `pm_projects_client_id_fkey` (`f`): `FOREIGN KEY (client_id) REFERENCES pm_clients(id) ON DELETE CASCADE`
- `pm_projects_pkey` (`p`): `PRIMARY KEY (id)`
- `pm_projects_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `pm_projects_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_pm_projects_audit`: `CREATE TRIGGER trg_pm_projects_audit AFTER INSERT OR DELETE OR UPDATE ON public.pm_projects FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_pm_projects_trace`: `CREATE TRIGGER trg_pm_projects_trace BEFORE INSERT OR UPDATE ON public.pm_projects FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `pm_staff`

- **RLS Enabled**: `true`
- **Columns**: 15

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `full_name` | `text` | NO | `—` |
| `agency_role` | `text` | NO | `'project_manager'::text` |
| `email` | `text` | YES | `—` |
| `phone` | `text` | YES | `—` |
| `is_active` | `boolean` | NO | `true` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `pm_staff_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `pm_staff_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `pm_staff_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `pm_staff_pkey` (`p`): `PRIMARY KEY (id)`
- `pm_staff_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `pm_staff_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_pm_staff_audit`: `CREATE TRIGGER trg_pm_staff_audit AFTER INSERT OR DELETE OR UPDATE ON public.pm_staff FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_pm_staff_trace`: `CREATE TRIGGER trg_pm_staff_trace BEFORE INSERT OR UPDATE ON public.pm_staff FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `pm_talents`

- **RLS Enabled**: `true`
- **Columns**: 37

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `full_name` | `text` | NO | `—` |
| `gender` | `text` | NO | `'Female'::text` |
| `birth_date` | `date` | YES | `—` |
| `age` | `integer` | YES | `—` |
| `phone` | `text` | NO | `—` |
| `email` | `text` | YES | `—` |
| `wilaya_code` | `text` | NO | `'16'::text` |
| `wilaya_name` | `text` | NO | `'Alger'::text` |
| `commune` | `text` | NO | `'Bab Ezzouar'::text` |
| `has_driver_license` | `boolean` | NO | `false` |
| `is_vehicle_owner` | `boolean` | NO | `false` |
| `desired_roles` | `text[]` | YES | `ARRAY['Animator'::text]` |
| `languages` | `text[]` | YES | `ARRAY['Arabic'::text, 'French'::text]` |
| `portrait_photo_url` | `text` | YES | `—` |
| `full_body_photo_url` | `text` | YES | `—` |
| `cv_document_url` | `text` | YES | `—` |
| `cni_document_url` | `text` | YES | `—` |
| `ccp_number` | `text` | NO | `—` |
| `ccp_key` | `text` | NO | `—` |
| `initial_hr_score` | `numeric` | NO | `4.0` |
| `average_mission_rating` | `numeric` | NO | `4.5` |
| `consolidated_score` | `numeric` | NO | `4.25` |
| `completed_missions_count` | `integer` | NO | `0` |
| `absences_count` | `integer` | NO | `0` |
| `is_hr_verified` | `boolean` | NO | `true` |
| `status` | `text` | NO | `'active'::text` |
| `hr_notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `account_id` | `uuid` | YES | `—` |
| `business_id` | `uuid` | YES | `—` |
| `branch_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `pm_talents_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `pm_talents_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `pm_talents_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `pm_talents_pkey` (`p`): `PRIMARY KEY (id)`
- `pm_talents_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `pm_talents_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_pm_talents_audit`: `CREATE TRIGGER trg_pm_talents_audit AFTER INSERT OR DELETE OR UPDATE ON public.pm_talents FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_pm_talents_trace`: `CREATE TRIGGER trg_pm_talents_trace BEFORE INSERT OR UPDATE ON public.pm_talents FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `pos_customers`

- **RLS Enabled**: `true`
- **Columns**: 16

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `full_name` | `text` | NO | `—` |
| `phone` | `text` | YES | `—` |
| `email` | `text` | YES | `—` |
| `loyalty_points` | `integer` | NO | `0` |
| `credit_balance_dzd` | `numeric(12,2)` | NO | `0` |
| `notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `pos_customers_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `pos_customers_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `pos_customers_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `pos_customers_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `pos_customers_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_pos_customers_audit`: `CREATE TRIGGER trg_pos_customers_audit AFTER INSERT OR DELETE OR UPDATE ON public.pos_customers FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_pos_customers_trace`: `CREATE TRIGGER trg_pos_customers_trace BEFORE INSERT OR UPDATE ON public.pos_customers FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `pos_parked_orders`

- **RLS Enabled**: `true`
- **Columns**: 17

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `label` | `text` | NO | `—` |
| `customer_name` | `text` | YES | `—` |
| `table_number` | `text` | YES | `—` |
| `items` | `jsonb` | NO | `'[]'::jsonb` |
| `discount` | `numeric(12,2)` | NO | `0` |
| `total_amount` | `numeric(12,2)` | NO | `0` |
| `notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `pos_parked_orders_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `pos_parked_orders_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `pos_parked_orders_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `pos_parked_orders_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `pos_parked_orders_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_pos_parked_orders_audit`: `CREATE TRIGGER trg_pos_parked_orders_audit AFTER INSERT OR DELETE OR UPDATE ON public.pos_parked_orders FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_pos_parked_orders_trace`: `CREATE TRIGGER trg_pos_parked_orders_trace BEFORE INSERT OR UPDATE ON public.pos_parked_orders FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `pos_products`

- **RLS Enabled**: `true`
- **Columns**: 23

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `name` | `text` | NO | `—` |
| `description` | `text` | YES | `—` |
| `sku` | `text` | YES | `—` |
| `barcode` | `text` | YES | `—` |
| `category` | `text` | NO | `'General'::text` |
| `price_amount` | `numeric(12,2)` | NO | `0` |
| `cost_amount` | `numeric(12,2)` | NO | `0` |
| `stock_quantity` | `numeric(12,2)` | NO | `0` |
| `reorder_level` | `numeric(12,2)` | NO | `5` |
| `tax_rate` | `numeric(5,2)` | NO | `19` |
| `image_url` | `text` | YES | `—` |
| `is_pinned` | `boolean` | NO | `false` |
| `is_active` | `boolean` | NO | `true` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `pos_products_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `pos_products_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `pos_products_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `pos_products_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `pos_products_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_pos_products_audit`: `CREATE TRIGGER trg_pos_products_audit AFTER INSERT OR DELETE OR UPDATE ON public.pos_products FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_pos_products_trace`: `CREATE TRIGGER trg_pos_products_trace BEFORE INSERT OR UPDATE ON public.pos_products FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `pos_receipt_configs`

- **RLS Enabled**: `true`
- **Columns**: 17

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `header_title` | `text` | NO | `'ATRIUM POS'::text` |
| `footer_message` | `text` | YES | `—` |
| `show_tax_breakdown` | `boolean` | NO | `true` |
| `paper_width_mm` | `integer` | NO | `80` |
| `nif` | `text` | YES | `—` |
| `rc_number` | `text` | YES | `—` |
| `nis` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `pos_receipt_configs_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `pos_receipt_configs_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `pos_receipt_configs_branch_id_key` (`u`): `UNIQUE (branch_id)`
- `pos_receipt_configs_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `pos_receipt_configs_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `pos_receipt_configs_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_pos_receipt_configs_audit`: `CREATE TRIGGER trg_pos_receipt_configs_audit AFTER INSERT OR DELETE OR UPDATE ON public.pos_receipt_configs FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_pos_receipt_configs_trace`: `CREATE TRIGGER trg_pos_receipt_configs_trace BEFORE INSERT OR UPDATE ON public.pos_receipt_configs FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `pos_sale_items`

- **RLS Enabled**: `true`
- **Columns**: 17

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `sale_id` | `uuid` | NO | `—` |
| `product_id` | `uuid` | YES | `—` |
| `product_name` | `text` | NO | `—` |
| `quantity` | `numeric(12,2)` | NO | `1` |
| `unit_price` | `numeric(12,2)` | NO | `0` |
| `tax_amount` | `numeric(12,2)` | NO | `0` |
| `total_price` | `numeric(12,2)` | NO | `0` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `pos_sale_items_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `pos_sale_items_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `pos_sale_items_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `pos_sale_items_pkey` (`p`): `PRIMARY KEY (id)`
- `pos_sale_items_product_id_fkey` (`f`): `FOREIGN KEY (product_id) REFERENCES pos_products(id) ON DELETE SET NULL`
- `pos_sale_items_sale_id_fkey` (`f`): `FOREIGN KEY (sale_id) REFERENCES pos_sales(id) ON DELETE CASCADE`

**RLS Policies**

- `pos_sale_items_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_pos_sale_items_audit`: `CREATE TRIGGER trg_pos_sale_items_audit AFTER INSERT OR DELETE OR UPDATE ON public.pos_sale_items FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_pos_sale_items_trace`: `CREATE TRIGGER trg_pos_sale_items_trace BEFORE INSERT OR UPDATE ON public.pos_sale_items FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `pos_sales`

- **RLS Enabled**: `true`
- **Columns**: 21

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `customer_id` | `uuid` | YES | `—` |
| `customer_name` | `text` | YES | `—` |
| `receipt_number` | `text` | NO | `—` |
| `subtotal_amount` | `numeric(12,2)` | NO | `0` |
| `discount_amount` | `numeric(12,2)` | NO | `0` |
| `tax_amount` | `numeric(12,2)` | NO | `0` |
| `total_amount` | `numeric(12,2)` | NO | `0` |
| `payment_method` | `text` | NO | `'Cash'::text` |
| `status` | `text` | NO | `'Completed'::text` |
| `notes` | `text` | YES | `—` |
| `sold_at` | `timestamp with time zone` | NO | `now()` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `pos_sales_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `pos_sales_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `pos_sales_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `pos_sales_customer_id_fkey` (`f`): `FOREIGN KEY (customer_id) REFERENCES pos_customers(id) ON DELETE SET NULL`
- `pos_sales_pkey` (`p`): `PRIMARY KEY (id)`
- `pos_sales_status_check` (`c`): `CHECK ((status = ANY (ARRAY['Completed'::text, 'Refunded'::text, 'Voided'::text])))`

**RLS Policies**

- `pos_sales_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_pos_sales_audit`: `CREATE TRIGGER trg_pos_sales_audit AFTER INSERT OR DELETE OR UPDATE ON public.pos_sales FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_pos_sales_trace`: `CREATE TRIGGER trg_pos_sales_trace BEFORE INSERT OR UPDATE ON public.pos_sales FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `pos_staff`

- **RLS Enabled**: `true`
- **Columns**: 14

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `full_name` | `text` | NO | `—` |
| `role` | `text` | NO | `'Cashier'::text` |
| `drawer_limit_dzd` | `numeric(12,2)` | NO | `100000` |
| `is_active` | `boolean` | NO | `true` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `pos_staff_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `pos_staff_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `pos_staff_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `pos_staff_pkey` (`p`): `PRIMARY KEY (id)`
- `pos_staff_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `pos_staff_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_pos_staff_audit`: `CREATE TRIGGER trg_pos_staff_audit AFTER INSERT OR DELETE OR UPDATE ON public.pos_staff FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_pos_staff_trace`: `CREATE TRIGGER trg_pos_staff_trace BEFORE INSERT OR UPDATE ON public.pos_staff FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `pos_stock_movements`

- **RLS Enabled**: `true`
- **Columns**: 18

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `product_id` | `uuid` | YES | `—` |
| `product_name` | `text` | NO | `—` |
| `movement_type` | `text` | NO | `—` |
| `quantity` | `numeric(12,2)` | NO | `—` |
| `previous_stock` | `numeric(12,2)` | NO | `0` |
| `new_stock` | `numeric(12,2)` | NO | `0` |
| `reason` | `text` | YES | `—` |
| `reference_id` | `uuid` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `pos_stock_movements_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `pos_stock_movements_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `pos_stock_movements_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `pos_stock_movements_movement_type_check` (`c`): `CHECK ((movement_type = ANY (ARRAY['in'::text, 'out'::text, 'adjustment'::text, 'sale'::text, 'refund'::text])))`
- `pos_stock_movements_pkey` (`p`): `PRIMARY KEY (id)`
- `pos_stock_movements_product_id_fkey` (`f`): `FOREIGN KEY (product_id) REFERENCES pos_products(id) ON DELETE SET NULL`

**RLS Policies**

- `pos_stock_movements_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_pos_stock_movements_audit`: `CREATE TRIGGER trg_pos_stock_movements_audit AFTER INSERT OR DELETE OR UPDATE ON public.pos_stock_movements FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_pos_stock_movements_trace`: `CREATE TRIGGER trg_pos_stock_movements_trace BEFORE INSERT OR UPDATE ON public.pos_stock_movements FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `products`

- **RLS Enabled**: `true`
- **Columns**: 21

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | YES | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `name` | `text` | NO | `—` |
| `description` | `text` | YES | `—` |
| `sku` | `text` | NO | `''::text` |
| `price_amount` | `numeric(12,2)` | NO | `0.00` |
| `cost_amount` | `numeric(12,2)` | NO | `0.00` |
| `stock_quantity` | `integer` | NO | `0` |
| `category` | `integer` | NO | `0` |
| `image_url` | `text` | YES | `—` |
| `reorder_level` | `integer` | NO | `0` |
| `is_active` | `boolean` | NO | `true` |
| `is_pinned` | `boolean` | NO | `false` |
| `is_deleted` | `boolean` | NO | `false` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `facility_id` | `uuid` | YES | `branch_id` |
| `tenant_id` | `uuid` | YES | `account_id` |
| `staff_id` | `uuid` | YES | `—` |

**Constraints**

- `products_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `products_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `products_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `products_pkey` (`p`): `PRIMARY KEY (id)`
- `products_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `Tenant isolation for products` (**ALL**, roles: `public`)
  - USING: `(account_id = get_auth_account_id())`
  - WITH CHECK: `(account_id = get_auth_account_id())`

**Triggers**

- `trg_products_resolve_hierarchy`: `CREATE TRIGGER trg_products_resolve_hierarchy BEFORE INSERT OR UPDATE ON public.products FOR EACH ROW EXECUTE FUNCTION fn_sync_resolve_branch_hierarchy()`

---

### Table: `re_clients`

- **RLS Enabled**: `true`
- **Columns**: 17

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `full_name` | `text` | NO | `—` |
| `client_type` | `text` | NO | `'Buyer'::text` |
| `phone` | `text` | YES | `—` |
| `email` | `text` | YES | `—` |
| `nin` | `text` | YES | `—` |
| `budget_dzd` | `numeric(16,2)` | NO | `0` |
| `notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `re_clients_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `re_clients_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `re_clients_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `re_clients_client_type_check` (`c`): `CHECK ((client_type = ANY (ARRAY['Buyer'::text, 'Tenant'::text, 'Landlord'::text, 'Investor'::text])))`
- `re_clients_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `re_clients_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_re_clients_audit`: `CREATE TRIGGER trg_re_clients_audit AFTER INSERT OR DELETE OR UPDATE ON public.re_clients FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_re_clients_trace`: `CREATE TRIGGER trg_re_clients_trace BEFORE INSERT OR UPDATE ON public.re_clients FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `re_inspections`

- **RLS Enabled**: `true`
- **Columns**: 18

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `lease_id` | `uuid` | YES | `—` |
| `property_title` | `text` | NO | `—` |
| `inspection_type` | `text` | NO | `—` |
| `inspection_date` | `date` | NO | `CURRENT_DATE` |
| `inspector_name` | `text` | YES | `—` |
| `checklist` | `jsonb` | NO | `'[]'::jsonb` |
| `overall_condition` | `text` | NO | `'Bon'::text` |
| `notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `re_inspections_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `re_inspections_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `re_inspections_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `re_inspections_inspection_type_check` (`c`): `CHECK ((inspection_type = ANY (ARRAY['Entrée'::text, 'Sortie'::text, 'Périodique'::text])))`
- `re_inspections_lease_id_fkey` (`f`): `FOREIGN KEY (lease_id) REFERENCES re_leases(id) ON DELETE SET NULL`
- `re_inspections_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `re_inspections_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_re_inspections_audit`: `CREATE TRIGGER trg_re_inspections_audit AFTER INSERT OR DELETE OR UPDATE ON public.re_inspections FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_re_inspections_trace`: `CREATE TRIGGER trg_re_inspections_trace BEFORE INSERT OR UPDATE ON public.re_inspections FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `re_leads`

- **RLS Enabled**: `true`
- **Columns**: 19

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `full_name` | `text` | NO | `—` |
| `phone` | `text` | YES | `—` |
| `source` | `text` | NO | `'Ouedkniss'::text` |
| `interest_type` | `text` | NO | `'Achat'::text` |
| `preferred_wilaya` | `text` | YES | `—` |
| `budget_dzd` | `numeric(16,2)` | NO | `0` |
| `stage` | `text` | NO | `'New'::text` |
| `assigned_agent_name` | `text` | YES | `—` |
| `notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `re_leads_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `re_leads_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `re_leads_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `re_leads_pkey` (`p`): `PRIMARY KEY (id)`
- `re_leads_stage_check` (`c`): `CHECK ((stage = ANY (ARRAY['New'::text, 'Contacted'::text, 'Qualified'::text, 'VisitBooked'::text, 'Negotiation'::text, 'ClosedWon'::text, 'Lost'::text])))`

**RLS Policies**

- `re_leads_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_re_leads_audit`: `CREATE TRIGGER trg_re_leads_audit AFTER INSERT OR DELETE OR UPDATE ON public.re_leads FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_re_leads_trace`: `CREATE TRIGGER trg_re_leads_trace BEFORE INSERT OR UPDATE ON public.re_leads FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `re_leases`

- **RLS Enabled**: `true`
- **Columns**: 21

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `lease_number` | `text` | NO | `—` |
| `property_id` | `uuid` | YES | `—` |
| `property_title` | `text` | NO | `—` |
| `tenant_name` | `text` | NO | `—` |
| `tenant_phone` | `text` | YES | `—` |
| `monthly_rent_dzd` | `numeric(14,2)` | NO | `0` |
| `security_deposit_dzd` | `numeric(14,2)` | NO | `0` |
| `agency_fee_dzd` | `numeric(14,2)` | NO | `0` |
| `start_date` | `date` | NO | `CURRENT_DATE` |
| `end_date` | `date` | YES | `—` |
| `status` | `text` | NO | `'Active'::text` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `re_leases_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `re_leases_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `re_leases_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `re_leases_pkey` (`p`): `PRIMARY KEY (id)`
- `re_leases_property_id_fkey` (`f`): `FOREIGN KEY (property_id) REFERENCES re_properties(id) ON DELETE SET NULL`
- `re_leases_status_check` (`c`): `CHECK ((status = ANY (ARRAY['Draft'::text, 'Active'::text, 'Renewed'::text, 'Terminated'::text])))`

**RLS Policies**

- `re_leases_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_re_leases_audit`: `CREATE TRIGGER trg_re_leases_audit AFTER INSERT OR DELETE OR UPDATE ON public.re_leases FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_re_leases_trace`: `CREATE TRIGGER trg_re_leases_trace BEFORE INSERT OR UPDATE ON public.re_leases FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `re_mandates`

- **RLS Enabled**: `true`
- **Columns**: 19

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `mandate_number` | `text` | NO | `—` |
| `property_id` | `uuid` | YES | `—` |
| `property_title` | `text` | NO | `—` |
| `owner_name` | `text` | NO | `—` |
| `mandate_type` | `text` | NO | `'Exclusif'::text` |
| `commission_percent` | `numeric(5,2)` | NO | `2.5` |
| `start_date` | `date` | NO | `CURRENT_DATE` |
| `end_date` | `date` | YES | `—` |
| `status` | `text` | NO | `'Active'::text` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `re_mandates_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `re_mandates_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `re_mandates_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `re_mandates_mandate_type_check` (`c`): `CHECK ((mandate_type = ANY (ARRAY['Exclusif'::text, 'Simple'::text, 'GestionLocative'::text])))`
- `re_mandates_pkey` (`p`): `PRIMARY KEY (id)`
- `re_mandates_property_id_fkey` (`f`): `FOREIGN KEY (property_id) REFERENCES re_properties(id) ON DELETE SET NULL`

**RLS Policies**

- `re_mandates_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_re_mandates_audit`: `CREATE TRIGGER trg_re_mandates_audit AFTER INSERT OR DELETE OR UPDATE ON public.re_mandates FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_re_mandates_trace`: `CREATE TRIGGER trg_re_mandates_trace BEFORE INSERT OR UPDATE ON public.re_mandates FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `re_owner_ledger`

- **RLS Enabled**: `true`
- **Columns**: 16

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `owner_name` | `text` | NO | `—` |
| `property_title` | `text` | YES | `—` |
| `entry_type` | `text` | NO | `—` |
| `amount_dzd` | `numeric(14,2)` | NO | `0` |
| `entry_date` | `date` | NO | `CURRENT_DATE` |
| `reference` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `re_owner_ledger_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `re_owner_ledger_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `re_owner_ledger_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `re_owner_ledger_entry_type_check` (`c`): `CHECK ((entry_type = ANY (ARRAY['RentCredit'::text, 'AgencyFee'::text, 'MaintenanceDebit'::text, 'Payout'::text])))`
- `re_owner_ledger_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `re_owner_ledger_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_re_owner_ledger_audit`: `CREATE TRIGGER trg_re_owner_ledger_audit AFTER INSERT OR DELETE OR UPDATE ON public.re_owner_ledger FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_re_owner_ledger_trace`: `CREATE TRIGGER trg_re_owner_ledger_trace BEFORE INSERT OR UPDATE ON public.re_owner_ledger FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `re_properties`

- **RLS Enabled**: `true`
- **Columns**: 26

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `reference_code` | `text` | NO | `—` |
| `title` | `text` | NO | `—` |
| `property_type` | `text` | NO | `'Appartement'::text` |
| `transaction_type` | `text` | NO | `'Location'::text` |
| `wilaya` | `text` | NO | `'16 Alger'::text` |
| `commune` | `text` | YES | `—` |
| `address` | `text` | YES | `—` |
| `surface_sqm` | `numeric(10,2)` | NO | `0` |
| `rooms` | `integer` | NO | `3` |
| `asking_price_dzd` | `numeric(16,2)` | NO | `0` |
| `monthly_rent_dzd` | `numeric(14,2)` | NO | `0` |
| `owner_name` | `text` | YES | `—` |
| `owner_phone` | `text` | YES | `—` |
| `status` | `text` | NO | `'Disponible'::text` |
| `legal_act_type` | `text` | YES | `'Acte Notarié'::text` |
| `features` | `jsonb` | NO | `'[]'::jsonb` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `re_properties_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `re_properties_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `re_properties_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `re_properties_pkey` (`p`): `PRIMARY KEY (id)`
- `re_properties_transaction_type_check` (`c`): `CHECK ((transaction_type = ANY (ARRAY['Vente'::text, 'Location'::text, 'Saisonnier'::text])))`

**RLS Policies**

- `re_properties_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_re_properties_audit`: `CREATE TRIGGER trg_re_properties_audit AFTER INSERT OR DELETE OR UPDATE ON public.re_properties FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_re_properties_trace`: `CREATE TRIGGER trg_re_properties_trace BEFORE INSERT OR UPDATE ON public.re_properties FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `re_rent_schedules`

- **RLS Enabled**: `true`
- **Columns**: 17

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `lease_id` | `uuid` | NO | `—` |
| `period_label` | `text` | NO | `—` |
| `due_date` | `date` | NO | `—` |
| `amount_dzd` | `numeric(14,2)` | NO | `0` |
| `paid_amount_dzd` | `numeric(14,2)` | NO | `0` |
| `status` | `text` | NO | `'Due'::text` |
| `paid_at` | `timestamp with time zone` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `re_rent_schedules_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `re_rent_schedules_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `re_rent_schedules_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `re_rent_schedules_lease_id_fkey` (`f`): `FOREIGN KEY (lease_id) REFERENCES re_leases(id) ON DELETE CASCADE`
- `re_rent_schedules_pkey` (`p`): `PRIMARY KEY (id)`
- `re_rent_schedules_status_check` (`c`): `CHECK ((status = ANY (ARRAY['Due'::text, 'Partial'::text, 'Paid'::text, 'Overdue'::text])))`

**RLS Policies**

- `re_rent_schedules_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_re_rent_schedules_audit`: `CREATE TRIGGER trg_re_rent_schedules_audit AFTER INSERT OR DELETE OR UPDATE ON public.re_rent_schedules FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_re_rent_schedules_trace`: `CREATE TRIGGER trg_re_rent_schedules_trace BEFORE INSERT OR UPDATE ON public.re_rent_schedules FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `re_sales`

- **RLS Enabled**: `true`
- **Columns**: 19

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `property_id` | `uuid` | YES | `—` |
| `property_title` | `text` | NO | `—` |
| `buyer_name` | `text` | NO | `—` |
| `seller_name` | `text` | NO | `—` |
| `sale_price_dzd` | `numeric(16,2)` | NO | `0` |
| `commission_dzd` | `numeric(14,2)` | NO | `0` |
| `notary_name` | `text` | YES | `—` |
| `stage` | `text` | NO | `'Promesse'::text` |
| `closing_date` | `date` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `re_sales_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `re_sales_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `re_sales_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `re_sales_pkey` (`p`): `PRIMARY KEY (id)`
- `re_sales_property_id_fkey` (`f`): `FOREIGN KEY (property_id) REFERENCES re_properties(id) ON DELETE SET NULL`
- `re_sales_stage_check` (`c`): `CHECK ((stage = ANY (ARRAY['Promesse'::text, 'Notaire'::text, 'Enregistrement'::text, 'Finalisé'::text])))`

**RLS Policies**

- `re_sales_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_re_sales_audit`: `CREATE TRIGGER trg_re_sales_audit AFTER INSERT OR DELETE OR UPDATE ON public.re_sales FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_re_sales_trace`: `CREATE TRIGGER trg_re_sales_trace BEFORE INSERT OR UPDATE ON public.re_sales FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `re_staff`

- **RLS Enabled**: `true`
- **Columns**: 14

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `full_name` | `text` | NO | `—` |
| `role` | `text` | NO | `'Agent'::text` |
| `commission_split_percent` | `numeric(5,2)` | NO | `30` |
| `is_active` | `boolean` | NO | `true` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `re_staff_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `re_staff_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `re_staff_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `re_staff_pkey` (`p`): `PRIMARY KEY (id)`
- `re_staff_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `re_staff_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_re_staff_audit`: `CREATE TRIGGER trg_re_staff_audit AFTER INSERT OR DELETE OR UPDATE ON public.re_staff FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_re_staff_trace`: `CREATE TRIGGER trg_re_staff_trace BEFORE INSERT OR UPDATE ON public.re_staff FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `re_visits`

- **RLS Enabled**: `true`
- **Columns**: 18

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `property_id` | `uuid` | YES | `—` |
| `property_title` | `text` | NO | `—` |
| `client_name` | `text` | NO | `—` |
| `client_phone` | `text` | YES | `—` |
| `agent_name` | `text` | YES | `—` |
| `visit_at` | `timestamp with time zone` | NO | `now()` |
| `status` | `text` | NO | `'Scheduled'::text` |
| `feedback` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `re_visits_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `re_visits_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `re_visits_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `re_visits_pkey` (`p`): `PRIMARY KEY (id)`
- `re_visits_property_id_fkey` (`f`): `FOREIGN KEY (property_id) REFERENCES re_properties(id) ON DELETE SET NULL`
- `re_visits_status_check` (`c`): `CHECK ((status = ANY (ARRAY['Scheduled'::text, 'Completed'::text, 'Cancelled'::text, 'NoShow'::text])))`

**RLS Policies**

- `re_visits_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_re_visits_audit`: `CREATE TRIGGER trg_re_visits_audit AFTER INSERT OR DELETE OR UPDATE ON public.re_visits FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_re_visits_trace`: `CREATE TRIGGER trg_re_visits_trace BEFORE INSERT OR UPDATE ON public.re_visits FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `registration_requests`

- **RLS Enabled**: `true`
- **Columns**: 10

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `payload` | `jsonb` | NO | `'{}'::jsonb` |
| `status` | `text` | NO | `'pending'::text` |
| `error_message` | `text` | YES | `—` |
| `requested_at` | `timestamp with time zone` | NO | `now()` |
| `processed_at` | `timestamp with time zone` | YES | `—` |
| `business_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |

**Constraints**

- `chk_rr_status` (`c`): `CHECK ((status = ANY (ARRAY['pending'::text, 'processed'::text, 'failed'::text])))`
- `fk_rr_account` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `fk_rr_branch` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `registration_requests_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `registration_requests_pkey` (`p`): `PRIMARY KEY (id)`
- `registration_requests_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `rr_tenant_all` (**ALL**, roles: `authenticated`)
  - USING: `(account_id = get_auth_account_id())`
  - WITH CHECK: `(account_id = get_auth_account_id())`

---

### Table: `registrations`

- **RLS Enabled**: `true`
- **Columns**: 13

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `member_id` | `uuid` | YES | `—` |
| `local_registration_id` | `text` | YES | `—` |
| `status` | `text` | NO | `'pending'::text` |
| `plan_name` | `text` | YES | `—` |
| `start_date` | `date` | YES | `—` |
| `end_date` | `date` | YES | `—` |
| `amount_paid` | `numeric(10,2)` | YES | `—` |
| `synced_at` | `timestamp with time zone` | NO | `now()` |
| `business_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |

**Constraints**

- `chk_reg_status` (`c`): `CHECK ((status = ANY (ARRAY['pending'::text, 'active'::text, 'expired'::text, 'cancelled'::text])))`
- `fk_reg_account` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `fk_reg_branch` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `fk_reg_member` (`f`): `FOREIGN KEY (member_id) REFERENCES members_directory(id) ON DELETE SET NULL`
- `registrations_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `registrations_pkey` (`p`): `PRIMARY KEY (id)`
- `registrations_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `reg_tenant_all` (**ALL**, roles: `authenticated`)
  - USING: `(account_id = get_auth_account_id())`
  - WITH CHECK: `(account_id = get_auth_account_id())`

---

### Table: `rental_booking_addons`

- **RLS Enabled**: `true`
- **Columns**: 15

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `booking_id` | `uuid` | NO | `—` |
| `title` | `text` | NO | `—` |
| `quantity` | `numeric(10,2)` | NO | `1` |
| `unit_price` | `numeric(12,2)` | NO | `0` |
| `total_price` | `numeric(12,2)` | NO | `0` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `rental_booking_addons_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `rental_booking_addons_booking_id_fkey` (`f`): `FOREIGN KEY (booking_id) REFERENCES rental_bookings(id) ON DELETE CASCADE`
- `rental_booking_addons_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `rental_booking_addons_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `rental_booking_addons_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `rental_booking_addons_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_rental_booking_addons_audit`: `CREATE TRIGGER trg_rental_booking_addons_audit AFTER INSERT OR DELETE OR UPDATE ON public.rental_booking_addons FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_rental_booking_addons_trace`: `CREATE TRIGGER trg_rental_booking_addons_trace BEFORE INSERT OR UPDATE ON public.rental_booking_addons FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `rental_bookings`

- **RLS Enabled**: `true`
- **Columns**: 35

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `renter_id` | `uuid` | YES | `—` |
| `renter_name` | `text` | NO | `—` |
| `renter_phone` | `text` | NO | `—` |
| `renter_email` | `text` | YES | `—` |
| `renter_company` | `text` | YES | `—` |
| `unit_id` | `uuid` | YES | `—` |
| `unit_name` | `text` | NO | `—` |
| `unit_type` | `text` | NO | `'Room'::text` |
| `purpose` | `text` | NO | `—` |
| `start_date_time` | `timestamp with time zone` | NO | `—` |
| `end_date_time` | `timestamp with time zone` | NO | `—` |
| `duration_hours` | `numeric` | NO | `1` |
| `attendee_count` | `integer` | NO | `1` |
| `status` | `text` | NO | `'Confirmed'::text` |
| `base_amount` | `numeric` | NO | `0` |
| `addons_amount` | `numeric` | NO | `0` |
| `total_amount` | `numeric` | NO | `0` |
| `currency` | `text` | NO | `'DZD'::text` |
| `deposit_amount` | `numeric` | NO | `0` |
| `deposit_status` | `text` | NO | `'Held'::text` |
| `paid_amount` | `numeric` | NO | `0` |
| `balance_due` | `numeric` | NO | `0` |
| `addons` | `jsonb` | NO | `'[]'::jsonb` |
| `contract_signed` | `boolean` | NO | `true` |
| `notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `business_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `rental_bookings_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `rental_bookings_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `rental_bookings_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `rental_bookings_pkey` (`p`): `PRIMARY KEY (id)`
- `rental_bookings_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `rental_bookings_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_rental_booking_overlap`: `CREATE TRIGGER trg_rental_booking_overlap BEFORE INSERT OR UPDATE ON public.rental_bookings FOR EACH ROW EXECUTE FUNCTION fn_rental_check_booking_overlap()`
- `trg_rental_bookings_audit`: `CREATE TRIGGER trg_rental_bookings_audit AFTER INSERT OR DELETE OR UPDATE ON public.rental_bookings FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_rental_bookings_trace`: `CREATE TRIGGER trg_rental_bookings_trace BEFORE INSERT OR UPDATE ON public.rental_bookings FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `rental_renters`

- **RLS Enabled**: `true`
- **Columns**: 19

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `full_name` | `text` | NO | `—` |
| `company_name` | `text` | YES | `—` |
| `email` | `text` | NO | `—` |
| `phone` | `text` | NO | `—` |
| `id_doc_number` | `text` | YES | `—` |
| `total_bookings` | `integer` | NO | `0` |
| `total_spent` | `numeric` | NO | `0` |
| `currency` | `text` | NO | `'DZD'::text` |
| `notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `business_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `rental_renters_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `rental_renters_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `rental_renters_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `rental_renters_pkey` (`p`): `PRIMARY KEY (id)`
- `rental_renters_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `rental_renters_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_rental_renters_audit`: `CREATE TRIGGER trg_rental_renters_audit AFTER INSERT OR DELETE OR UPDATE ON public.rental_renters FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_rental_renters_trace`: `CREATE TRIGGER trg_rental_renters_trace BEFORE INSERT OR UPDATE ON public.rental_renters FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `rental_security_deposits`

- **RLS Enabled**: `true`
- **Columns**: 20

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `booking_id` | `uuid` | YES | `—` |
| `renter_name` | `text` | NO | `—` |
| `unit_name` | `text` | NO | `—` |
| `amount` | `numeric` | NO | `0` |
| `currency` | `text` | NO | `'DZD'::text` |
| `payment_method` | `text` | NO | `'Cash'::text` |
| `status` | `text` | NO | `'Held'::text` |
| `deduction_reason` | `text` | YES | `—` |
| `collected_at` | `timestamp with time zone` | NO | `now()` |
| `released_at` | `timestamp with time zone` | YES | `—` |
| `business_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `security_deposits_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `security_deposits_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `security_deposits_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `security_deposits_pkey` (`p`): `PRIMARY KEY (id)`
- `security_deposits_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `rental_security_deposits_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_rental_security_deposits_audit`: `CREATE TRIGGER trg_rental_security_deposits_audit AFTER INSERT OR DELETE OR UPDATE ON public.rental_security_deposits FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_rental_security_deposits_trace`: `CREATE TRIGGER trg_rental_security_deposits_trace BEFORE INSERT OR UPDATE ON public.rental_security_deposits FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `rental_staff`

- **RLS Enabled**: `true`
- **Columns**: 13

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `full_name` | `text` | NO | `—` |
| `role` | `text` | NO | `'Concierge'::text` |
| `is_active` | `boolean` | NO | `true` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `rental_staff_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `rental_staff_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `rental_staff_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `rental_staff_pkey` (`p`): `PRIMARY KEY (id)`
- `rental_staff_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `rental_staff_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_rental_staff_audit`: `CREATE TRIGGER trg_rental_staff_audit AFTER INSERT OR DELETE OR UPDATE ON public.rental_staff FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_rental_staff_trace`: `CREATE TRIGGER trg_rental_staff_trace BEFORE INSERT OR UPDATE ON public.rental_staff FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `rental_units`

- **RLS Enabled**: `true`
- **Columns**: 22

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `name` | `text` | NO | `—` |
| `code` | `text` | NO | `—` |
| `type` | `text` | NO | `'Room'::text` |
| `capacity` | `integer` | NO | `10` |
| `surface_area_sqm` | `numeric` | YES | `—` |
| `hourly_rate` | `numeric` | NO | `0` |
| `daily_rate` | `numeric` | NO | `0` |
| `currency` | `text` | NO | `'DZD'::text` |
| `amenities` | `text[]` | NO | `'{}'::text[]` |
| `status` | `text` | NO | `'Available'::text` |
| `description` | `text` | YES | `—` |
| `color_hex` | `text` | YES | `'#8B5CF6'::text` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `business_id` | `uuid` | YES | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `rentable_units_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `rentable_units_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `rentable_units_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `rentable_units_pkey` (`p`): `PRIMARY KEY (id)`
- `rentable_units_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `rental_units_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_rental_units_audit`: `CREATE TRIGGER trg_rental_units_audit AFTER INSERT OR DELETE OR UPDATE ON public.rental_units FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_rental_units_trace`: `CREATE TRIGGER trg_rental_units_trace BEFORE INSERT OR UPDATE ON public.rental_units FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `sale_items`

- **RLS Enabled**: `true`
- **Columns**: 13

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `sale_id` | `uuid` | NO | `—` |
| `product_id` | `uuid` | YES | `—` |
| `name_snapshot` | `text` | NO | `''::text` |
| `quantity` | `integer` | NO | `1` |
| `price_snapshot` | `numeric(12,2)` | NO | `0.00` |
| `tax_amount` | `numeric(12,2)` | NO | `0.00` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `tenant_id` | `uuid` | YES | `account_id` |
| `product_name` | `text` | YES | `—` |
| `unit_price` | `numeric(12,2)` | NO | `0.00` |
| `total_price` | `numeric(12,2)` | NO | `0.00` |

**Constraints**

- `sale_items_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `sale_items_pkey` (`p`): `PRIMARY KEY (id)`
- `sale_items_product_id_fkey` (`f`): `FOREIGN KEY (product_id) REFERENCES products(id) ON DELETE SET NULL`
- `sale_items_sale_id_fkey` (`f`): `FOREIGN KEY (sale_id) REFERENCES sales(id) ON DELETE CASCADE`

**RLS Policies**

- `Tenant isolation for sale_items` (**ALL**, roles: `public`)
  - USING: `(account_id = get_auth_account_id())`
  - WITH CHECK: `(account_id = get_auth_account_id())`

---

### Table: `sales`

- **RLS Enabled**: `true`
- **Columns**: 17

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | YES | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `member_id` | `uuid` | YES | `—` |
| `total_amount` | `numeric(12,2)` | NO | `0.00` |
| `payment_method` | `integer` | NO | `1` |
| `timestamp` | `timestamp with time zone` | NO | `now()` |
| `is_deleted` | `boolean` | NO | `false` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `facility_id` | `uuid` | YES | `branch_id` |
| `tenant_id` | `uuid` | YES | `account_id` |
| `sale_date` | `timestamp with time zone` | YES | `now()` |
| `receipt_number` | `text` | YES | `—` |
| `notes` | `text` | YES | `—` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `staff_id` | `uuid` | YES | `—` |

**Constraints**

- `sales_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `sales_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `sales_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `sales_member_id_fkey` (`f`): `FOREIGN KEY (member_id) REFERENCES members(id) ON DELETE SET NULL`
- `sales_pkey` (`p`): `PRIMARY KEY (id)`
- `sales_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `Tenant isolation for sales` (**ALL**, roles: `public`)
  - USING: `(account_id = get_auth_account_id())`
  - WITH CHECK: `(account_id = get_auth_account_id())`

**Triggers**

- `trg_sales_resolve_hierarchy`: `CREATE TRIGGER trg_sales_resolve_hierarchy BEFORE INSERT OR UPDATE ON public.sales FOR EACH ROW EXECUTE FUNCTION fn_sync_resolve_branch_hierarchy()`

---

### Table: `salon_appointments`

- **RLS Enabled**: `true`
- **Columns**: 42

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `client_id` | `uuid` | YES | `—` |
| `client_name` | `text` | NO | `—` |
| `client_phone` | `text` | YES | `—` |
| `stylist_id` | `uuid` | YES | `—` |
| `staff_name` | `text` | NO | `—` |
| `service_id` | `uuid` | YES | `—` |
| `service_name` | `text` | NO | `—` |
| `appointment_date` | `date` | NO | `CURRENT_DATE` |
| `start_time` | `text` | NO | `—` |
| `end_time` | `text` | NO | `—` |
| `duration_minutes` | `integer` | NO | `45` |
| `price` | `numeric(12,2)` | NO | `0` |
| `status` | `text` | NO | `'Confirmed'::text` |
| `notes` | `text` | YES | `—` |
| `deposit_centimes` | `bigint` | NO | `0` |
| `deposit_status` | `text` | NO | `'none'::text` |
| `cancellation_cutoff_hours` | `integer` | NO | `24` |
| `refunded_deposit_centimes` | `bigint` | NO | `0` |
| `allergy_override_confirmed` | `boolean` | NO | `false` |
| `booking_channel` | `text` | NO | `'desk'::text` |
| `consumables_deducted` | `boolean` | NO | `false` |
| `package_id` | `uuid` | YES | `—` |
| `gift_card_code` | `text` | YES | `—` |
| `loyalty_points_used` | `integer` | NO | `0` |
| `loyalty_points_earned` | `integer` | NO | `0` |
| `is_paid` | `boolean` | NO | `false` |
| `payment_method` | `text` | YES | `—` |
| `workstation_id` | `uuid` | YES | `—` |
| `sale_id` | `uuid` | YES | `—` |
| `retail_products_total` | `numeric(12,2)` | NO | `0` |
| `tip_amount` | `numeric(12,2)` | NO | `0` |
| `version` | `integer` | NO | `1` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `salon_appointments_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `salon_appointments_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `salon_appointments_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `salon_appointments_client_id_fkey` (`f`): `FOREIGN KEY (client_id) REFERENCES salon_clients(id) ON DELETE SET NULL`
- `salon_appointments_deposit_status_check` (`c`): `CHECK ((deposit_status = ANY (ARRAY['none'::text, 'held'::text, 'paid'::text, 'applied'::text, 'forfeited'::text, 'refunded'::text])))`
- `salon_appointments_pkey` (`p`): `PRIMARY KEY (id)`
- `salon_appointments_service_id_fkey` (`f`): `FOREIGN KEY (service_id) REFERENCES salon_services(id) ON DELETE SET NULL`
- `salon_appointments_status_check` (`c`): `CHECK ((status = ANY (ARRAY['Confirmed'::text, 'Booked'::text, 'InChair'::text, 'Completed'::text, 'Cancelled'::text, 'NoShow'::text])))`
- `salon_appointments_stylist_id_fkey` (`f`): `FOREIGN KEY (stylist_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `salon_appointments_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_salon_appointments_audit`: `CREATE TRIGGER trg_salon_appointments_audit AFTER INSERT OR DELETE OR UPDATE ON public.salon_appointments FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_salon_appointments_trace`: `CREATE TRIGGER trg_salon_appointments_trace BEFORE INSERT OR UPDATE ON public.salon_appointments FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`
- `trg_salon_appointments_version`: `CREATE TRIGGER trg_salon_appointments_version BEFORE INSERT OR UPDATE ON public.salon_appointments FOR EACH ROW EXECUTE FUNCTION fn_salon_enforce_optimistic_version()`

---

### Table: `salon_chair_stations`

- **RLS Enabled**: `true`
- **Columns**: 22

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `chair_number` | `text` | NO | `—` |
| `stylist_id` | `uuid` | YES | `—` |
| `stylist_name` | `text` | YES | `—` |
| `current_appointment_id` | `uuid` | YES | `—` |
| `current_client_name` | `text` | YES | `—` |
| `current_service_name` | `text` | YES | `—` |
| `service_price_centimes` | `bigint` | YES | `—` |
| `stage` | `text` | NO | `'waiting'::text` |
| `current_sale_id` | `uuid` | YES | `—` |
| `status` | `text` | NO | `'Free'::text` |
| `started_at` | `timestamp with time zone` | YES | `—` |
| `version` | `integer` | NO | `1` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `salon_chair_stations_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `salon_chair_stations_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `salon_chair_stations_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `salon_chair_stations_pkey` (`p`): `PRIMARY KEY (id)`
- `salon_chair_stations_stage_check` (`c`): `CHECK ((stage = ANY (ARRAY['waiting'::text, 'in_progress'::text, 'completed'::text, 'paid'::text])))`
- `salon_chair_stations_status_check` (`c`): `CHECK ((status = ANY (ARRAY['Free'::text, 'Occupied'::text, 'Cleaning'::text, 'Break'::text])))`
- `salon_chair_stations_stylist_id_fkey` (`f`): `FOREIGN KEY (stylist_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `salon_chair_stations_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_salon_chair_stations_audit`: `CREATE TRIGGER trg_salon_chair_stations_audit AFTER INSERT OR DELETE OR UPDATE ON public.salon_chair_stations FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_salon_chair_stations_trace`: `CREATE TRIGGER trg_salon_chair_stations_trace BEFORE INSERT OR UPDATE ON public.salon_chair_stations FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`
- `trg_salon_chair_stations_version`: `CREATE TRIGGER trg_salon_chair_stations_version BEFORE INSERT OR UPDATE ON public.salon_chair_stations FOR EACH ROW EXECUTE FUNCTION fn_salon_enforce_optimistic_version()`

---

### Table: `salon_clients`

- **RLS Enabled**: `true`
- **Columns**: 40

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `full_name` | `text` | NO | `—` |
| `phone` | `text` | YES | `—` |
| `email` | `text` | YES | `—` |
| `client_type` | `text` | NO | `'regular'::text` |
| `hair_type` | `text` | YES | `—` |
| `hair_length` | `text` | YES | `—` |
| `scalp_condition` | `text` | YES | `—` |
| `allergies` | `text` | YES | `—` |
| `patch_test_date` | `date` | YES | `—` |
| `preferred_stylist` | `text` | YES | `—` |
| `preferred_drink` | `text` | YES | `—` |
| `skin_type` | `text` | YES | `—` |
| `vip_tier` | `text` | YES | `'Standard'::text` |
| `hair_skin_notes` | `text` | YES | `—` |
| `color_formula` | `text` | YES | `—` |
| `color_formulas` | `jsonb` | NO | `'[]'::jsonb` |
| `balance` | `numeric(12,2)` | NO | `0` |
| `loyalty_points` | `integer` | NO | `0` |
| `total_visits` | `integer` | NO | `0` |
| `total_spent` | `numeric(12,2)` | NO | `0` |
| `last_visit_date` | `date` | YES | `—` |
| `notes` | `text` | YES | `—` |
| `lifecycle_stage` | `text` | NO | `'customer'::text` |
| `rfm_tier` | `text` | NO | `'new'::text` |
| `crm_party_id` | `uuid` | YES | `—` |
| `card_token` | `text` | YES | `—` |
| `barcode_value` | `text` | YES | `—` |
| `nfc_uid` | `text` | YES | `—` |
| `tags` | `text[]` | NO | `'{}'::text[]` |
| `version` | `integer` | NO | `1` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `salon_clients_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `salon_clients_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `salon_clients_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `salon_clients_client_type_check` (`c`): `CHECK ((client_type = ANY (ARRAY['regular'::text, 'vip'::text, 'walkin'::text])))`
- `salon_clients_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `salon_clients_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_salon_clients_audit`: `CREATE TRIGGER trg_salon_clients_audit AFTER INSERT OR DELETE OR UPDATE ON public.salon_clients FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_salon_clients_trace`: `CREATE TRIGGER trg_salon_clients_trace BEFORE INSERT OR UPDATE ON public.salon_clients FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`
- `trg_salon_clients_version`: `CREATE TRIGGER trg_salon_clients_version BEFORE INSERT OR UPDATE ON public.salon_clients FOR EACH ROW EXECUTE FUNCTION fn_salon_enforce_optimistic_version()`

---

### Table: `salon_consent_forms`

- **RLS Enabled**: `true`
- **Columns**: 23

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `client_id` | `uuid` | YES | `—` |
| `client_name` | `text` | NO | `—` |
| `appointment_id` | `uuid` | YES | `—` |
| `service_id` | `uuid` | YES | `—` |
| `service_name` | `text` | NO | `—` |
| `protocol_type` | `text` | NO | `—` |
| `medical_checklist` | `jsonb` | NO | `'{}'::jsonb` |
| `allergies_acknowledged` | `boolean` | NO | `false` |
| `signature_data_url` | `text` | NO | `—` |
| `before_photo_path` | `text` | YES | `—` |
| `after_photo_path` | `text` | YES | `—` |
| `signed_at` | `timestamp with time zone` | NO | `now()` |
| `version` | `integer` | NO | `1` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `salon_consent_forms_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `salon_consent_forms_appointment_id_fkey` (`f`): `FOREIGN KEY (appointment_id) REFERENCES salon_appointments(id) ON DELETE SET NULL`
- `salon_consent_forms_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `salon_consent_forms_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `salon_consent_forms_client_id_fkey` (`f`): `FOREIGN KEY (client_id) REFERENCES salon_clients(id) ON DELETE SET NULL`
- `salon_consent_forms_pkey` (`p`): `PRIMARY KEY (id)`
- `salon_consent_forms_service_id_fkey` (`f`): `FOREIGN KEY (service_id) REFERENCES salon_services(id) ON DELETE SET NULL`

**RLS Policies**

- `salon_consent_forms_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_salon_consent_forms_audit`: `CREATE TRIGGER trg_salon_consent_forms_audit AFTER INSERT OR DELETE OR UPDATE ON public.salon_consent_forms FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_salon_consent_forms_trace`: `CREATE TRIGGER trg_salon_consent_forms_trace BEFORE INSERT OR UPDATE ON public.salon_consent_forms FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`
- `trg_salon_consent_forms_version`: `CREATE TRIGGER trg_salon_consent_forms_version BEFORE INSERT OR UPDATE ON public.salon_consent_forms FOR EACH ROW EXECUTE FUNCTION fn_salon_enforce_optimistic_version()`

---

### Table: `salon_gift_cards`

- **RLS Enabled**: `true`
- **Columns**: 21

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `code` | `text` | NO | `—` |
| `recipient_name` | `text` | NO | `—` |
| `recipient_phone` | `text` | YES | `—` |
| `purchaser_name` | `text` | YES | `—` |
| `initial_centimes` | `bigint` | NO | `0` |
| `remaining_centimes` | `bigint` | NO | `0` |
| `expires_at` | `date` | YES | `—` |
| `payment_method` | `text` | YES | `—` |
| `sale_id` | `uuid` | YES | `—` |
| `status` | `text` | NO | `'active'::text` |
| `version` | `integer` | NO | `1` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `salon_gift_cards_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `salon_gift_cards_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `salon_gift_cards_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `salon_gift_cards_pkey` (`p`): `PRIMARY KEY (id)`
- `salon_gift_cards_status_check` (`c`): `CHECK ((status = ANY (ARRAY['active'::text, 'redeemed'::text, 'expired'::text, 'void'::text, 'voided'::text])))`

**RLS Policies**

- `salon_gift_cards_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_salon_gift_cards_audit`: `CREATE TRIGGER trg_salon_gift_cards_audit AFTER INSERT OR DELETE OR UPDATE ON public.salon_gift_cards FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_salon_gift_cards_trace`: `CREATE TRIGGER trg_salon_gift_cards_trace BEFORE INSERT OR UPDATE ON public.salon_gift_cards FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`
- `trg_salon_gift_cards_version`: `CREATE TRIGGER trg_salon_gift_cards_version BEFORE INSERT OR UPDATE ON public.salon_gift_cards FOR EACH ROW EXECUTE FUNCTION fn_salon_enforce_optimistic_version()`

---

### Table: `salon_hammam_sessions`

- **RLS Enabled**: `true`
- **Columns**: 30

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `cabin_name` | `text` | NO | `—` |
| `gender_block` | `text` | NO | `'women'::text` |
| `client_id` | `uuid` | YES | `—` |
| `client_name` | `text` | NO | `—` |
| `client_phone` | `text` | YES | `—` |
| `attendant_id` | `uuid` | YES | `—` |
| `attendant_name` | `text` | YES | `—` |
| `session_date` | `date` | NO | `CURRENT_DATE` |
| `start_time` | `text` | NO | `—` |
| `end_time` | `text` | NO | `—` |
| `capacity` | `integer` | NO | `1` |
| `booked_count` | `integer` | NO | `1` |
| `addons` | `jsonb` | NO | `'[]'::jsonb` |
| `price_centimes` | `bigint` | NO | `0` |
| `status` | `text` | NO | `'Booked'::text` |
| `is_paid` | `boolean` | NO | `false` |
| `payment_method` | `text` | YES | `—` |
| `sale_id` | `uuid` | YES | `—` |
| `notes` | `text` | YES | `—` |
| `version` | `integer` | NO | `1` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `salon_hammam_sessions_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `salon_hammam_sessions_attendant_id_fkey` (`f`): `FOREIGN KEY (attendant_id) REFERENCES staff(id) ON DELETE SET NULL`
- `salon_hammam_sessions_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `salon_hammam_sessions_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `salon_hammam_sessions_client_id_fkey` (`f`): `FOREIGN KEY (client_id) REFERENCES salon_clients(id) ON DELETE SET NULL`
- `salon_hammam_sessions_gender_block_check` (`c`): `CHECK ((gender_block = ANY (ARRAY['women'::text, 'men'::text, 'private'::text])))`
- `salon_hammam_sessions_pkey` (`p`): `PRIMARY KEY (id)`
- `salon_hammam_sessions_status_check` (`c`): `CHECK ((status = ANY (ARRAY['Booked'::text, 'InSession'::text, 'Completed'::text, 'Cancelled'::text])))`

**RLS Policies**

- `salon_hammam_sessions_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_salon_hammam_sessions_audit`: `CREATE TRIGGER trg_salon_hammam_sessions_audit AFTER INSERT OR DELETE OR UPDATE ON public.salon_hammam_sessions FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_salon_hammam_sessions_trace`: `CREATE TRIGGER trg_salon_hammam_sessions_trace BEFORE INSERT OR UPDATE ON public.salon_hammam_sessions FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`
- `trg_salon_hammam_sessions_version`: `CREATE TRIGGER trg_salon_hammam_sessions_version BEFORE INSERT OR UPDATE ON public.salon_hammam_sessions FOR EACH ROW EXECUTE FUNCTION fn_salon_enforce_optimistic_version()`

---

### Table: `salon_loyalty_ledger`

- **RLS Enabled**: `true`
- **Columns**: 18

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `client_id` | `uuid` | NO | `—` |
| `client_name` | `text` | YES | `—` |
| `appointment_id` | `uuid` | YES | `—` |
| `points_delta` | `integer` | NO | `0` |
| `balance_after` | `integer` | NO | `0` |
| `reason` | `text` | NO | `—` |
| `recorded_at` | `timestamp with time zone` | NO | `now()` |
| `version` | `integer` | NO | `1` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `salon_loyalty_ledger_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `salon_loyalty_ledger_appointment_id_fkey` (`f`): `FOREIGN KEY (appointment_id) REFERENCES salon_appointments(id) ON DELETE SET NULL`
- `salon_loyalty_ledger_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `salon_loyalty_ledger_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `salon_loyalty_ledger_client_id_fkey` (`f`): `FOREIGN KEY (client_id) REFERENCES salon_clients(id) ON DELETE CASCADE`
- `salon_loyalty_ledger_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `salon_loyalty_ledger_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_salon_loyalty_ledger_audit`: `CREATE TRIGGER trg_salon_loyalty_ledger_audit AFTER INSERT OR DELETE OR UPDATE ON public.salon_loyalty_ledger FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_salon_loyalty_ledger_trace`: `CREATE TRIGGER trg_salon_loyalty_ledger_trace BEFORE INSERT OR UPDATE ON public.salon_loyalty_ledger FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`
- `trg_salon_loyalty_ledger_version`: `CREATE TRIGGER trg_salon_loyalty_ledger_version BEFORE INSERT OR UPDATE ON public.salon_loyalty_ledger FOR EACH ROW EXECUTE FUNCTION fn_salon_enforce_optimistic_version()`

---

### Table: `salon_prepaid_packages`

- **RLS Enabled**: `true`
- **Columns**: 23

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `client_id` | `uuid` | YES | `—` |
| `client_name` | `text` | NO | `—` |
| `package_name` | `text` | NO | `—` |
| `service_ids` | `jsonb` | NO | `'[]'::jsonb` |
| `category_filter` | `text` | YES | `—` |
| `total_sessions` | `integer` | NO | `1` |
| `remaining_sessions` | `integer` | NO | `1` |
| `price_centimes` | `bigint` | NO | `0` |
| `expires_at` | `date` | YES | `—` |
| `payment_method` | `text` | YES | `—` |
| `sale_id` | `uuid` | YES | `—` |
| `status` | `text` | NO | `'active'::text` |
| `version` | `integer` | NO | `1` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `salon_prepaid_packages_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `salon_prepaid_packages_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `salon_prepaid_packages_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `salon_prepaid_packages_client_id_fkey` (`f`): `FOREIGN KEY (client_id) REFERENCES salon_clients(id) ON DELETE SET NULL`
- `salon_prepaid_packages_pkey` (`p`): `PRIMARY KEY (id)`
- `salon_prepaid_packages_status_check` (`c`): `CHECK ((status = ANY (ARRAY['active'::text, 'exhausted'::text, 'expired'::text, 'refunded'::text])))`

**RLS Policies**

- `salon_prepaid_packages_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_salon_prepaid_packages_audit`: `CREATE TRIGGER trg_salon_prepaid_packages_audit AFTER INSERT OR DELETE OR UPDATE ON public.salon_prepaid_packages FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_salon_prepaid_packages_trace`: `CREATE TRIGGER trg_salon_prepaid_packages_trace BEFORE INSERT OR UPDATE ON public.salon_prepaid_packages FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`
- `trg_salon_prepaid_packages_version`: `CREATE TRIGGER trg_salon_prepaid_packages_version BEFORE INSERT OR UPDATE ON public.salon_prepaid_packages FOR EACH ROW EXECUTE FUNCTION fn_salon_enforce_optimistic_version()`

---

### Table: `salon_products`

- **RLS Enabled**: `true`
- **Columns**: 19

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `name` | `text` | NO | `—` |
| `sku` | `text` | YES | `—` |
| `category` | `text` | NO | `'Retail Care'::text` |
| `price_amount` | `numeric(12,2)` | NO | `0` |
| `cost_amount` | `numeric(12,2)` | NO | `0` |
| `stock_quantity` | `numeric(12,2)` | NO | `0` |
| `reorder_level` | `numeric(12,2)` | NO | `5` |
| `is_active` | `boolean` | NO | `true` |
| `version` | `integer` | NO | `1` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `salon_products_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `salon_products_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `salon_products_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `salon_products_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `salon_products_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_salon_products_audit`: `CREATE TRIGGER trg_salon_products_audit AFTER INSERT OR DELETE OR UPDATE ON public.salon_products FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_salon_products_trace`: `CREATE TRIGGER trg_salon_products_trace BEFORE INSERT OR UPDATE ON public.salon_products FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`
- `trg_salon_products_version`: `CREATE TRIGGER trg_salon_products_version BEFORE INSERT OR UPDATE ON public.salon_products FOR EACH ROW EXECUTE FUNCTION fn_salon_enforce_optimistic_version()`

---

### Table: `salon_sale_items`

- **RLS Enabled**: `true`
- **Columns**: 19

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `sale_id` | `uuid` | NO | `—` |
| `item_type` | `text` | NO | `'service'::text` |
| `item_ref_id` | `uuid` | YES | `—` |
| `item_name` | `text` | NO | `—` |
| `quantity` | `numeric(12,2)` | NO | `1` |
| `unit_price` | `numeric(12,2)` | NO | `0` |
| `total_price` | `numeric(12,2)` | NO | `0` |
| `stylist_id` | `uuid` | YES | `—` |
| `version` | `integer` | NO | `1` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `salon_sale_items_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `salon_sale_items_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `salon_sale_items_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `salon_sale_items_item_type_check` (`c`): `CHECK ((item_type = ANY (ARRAY['service'::text, 'product'::text, 'package'::text, 'gift_card'::text, 'hammam'::text])))`
- `salon_sale_items_pkey` (`p`): `PRIMARY KEY (id)`
- `salon_sale_items_sale_id_fkey` (`f`): `FOREIGN KEY (sale_id) REFERENCES salon_sales(id) ON DELETE CASCADE`

**RLS Policies**

- `salon_sale_items_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_salon_sale_items_audit`: `CREATE TRIGGER trg_salon_sale_items_audit AFTER INSERT OR DELETE OR UPDATE ON public.salon_sale_items FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_salon_sale_items_trace`: `CREATE TRIGGER trg_salon_sale_items_trace BEFORE INSERT OR UPDATE ON public.salon_sale_items FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`
- `trg_salon_sale_items_version`: `CREATE TRIGGER trg_salon_sale_items_version BEFORE INSERT OR UPDATE ON public.salon_sale_items FOR EACH ROW EXECUTE FUNCTION fn_salon_enforce_optimistic_version()`

---

### Table: `salon_sales`

- **RLS Enabled**: `true`
- **Columns**: 31

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `appointment_id` | `uuid` | YES | `—` |
| `client_id` | `uuid` | YES | `—` |
| `client_name` | `text` | YES | `—` |
| `subtotal` | `numeric(12,2)` | NO | `0` |
| `discount_amount` | `numeric(12,2)` | NO | `0` |
| `tax_amount` | `numeric(12,2)` | NO | `0` |
| `tip_centimes` | `bigint` | NO | `0` |
| `timbre_fiscal_dzd` | `numeric(12,2)` | NO | `0` |
| `total_amount` | `numeric(12,2)` | NO | `0` |
| `payment_method` | `text` | NO | `'Cash'::text` |
| `status` | `text` | NO | `'Completed'::text` |
| `source_type` | `text` | NO | `'checkout'::text` |
| `stylist_id` | `uuid` | YES | `—` |
| `stylist_name` | `text` | YES | `—` |
| `hammam_session_id` | `uuid` | YES | `—` |
| `void_reason` | `text` | YES | `—` |
| `voided_at` | `timestamp with time zone` | YES | `—` |
| `voided_by_staff_id` | `uuid` | YES | `—` |
| `notes` | `text` | YES | `—` |
| `sold_at` | `timestamp with time zone` | NO | `now()` |
| `version` | `integer` | NO | `1` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `salon_sales_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `salon_sales_appointment_id_fkey` (`f`): `FOREIGN KEY (appointment_id) REFERENCES salon_appointments(id) ON DELETE SET NULL`
- `salon_sales_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `salon_sales_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `salon_sales_client_id_fkey` (`f`): `FOREIGN KEY (client_id) REFERENCES salon_clients(id) ON DELETE SET NULL`
- `salon_sales_pkey` (`p`): `PRIMARY KEY (id)`
- `salon_sales_status_check` (`c`): `CHECK ((status = ANY (ARRAY['Completed'::text, 'Refunded'::text, 'Voided'::text])))`
- `salon_sales_stylist_id_fkey` (`f`): `FOREIGN KEY (stylist_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `salon_sales_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_salon_sales_audit`: `CREATE TRIGGER trg_salon_sales_audit AFTER INSERT OR DELETE OR UPDATE ON public.salon_sales FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_salon_sales_trace`: `CREATE TRIGGER trg_salon_sales_trace BEFORE INSERT OR UPDATE ON public.salon_sales FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`
- `trg_salon_sales_version`: `CREATE TRIGGER trg_salon_sales_version BEFORE INSERT OR UPDATE ON public.salon_sales FOR EACH ROW EXECUTE FUNCTION fn_salon_enforce_optimistic_version()`

---

### Table: `salon_services`

- **RLS Enabled**: `true`
- **Columns**: 24

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `name` | `text` | NO | `—` |
| `category` | `text` | NO | `'Styling'::text` |
| `duration_minutes` | `integer` | NO | `45` |
| `price_dzd` | `numeric(12,2)` | NO | `0` |
| `commission_percent` | `numeric(5,2)` | NO | `40` |
| `buffer_minutes` | `integer` | NO | `0` |
| `cost_price_centimes` | `bigint` | NO | `0` |
| `consumables` | `jsonb` | NO | `'[]'::jsonb` |
| `allergy_keywords` | `text[]` | NO | `'{}'::text[]` |
| `requires_consent` | `boolean` | NO | `false` |
| `description` | `text` | YES | `—` |
| `color_code` | `text` | YES | `—` |
| `is_active` | `boolean` | NO | `true` |
| `version` | `integer` | NO | `1` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `salon_services_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `salon_services_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `salon_services_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `salon_services_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `salon_services_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_salon_services_audit`: `CREATE TRIGGER trg_salon_services_audit AFTER INSERT OR DELETE OR UPDATE ON public.salon_services FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_salon_services_trace`: `CREATE TRIGGER trg_salon_services_trace BEFORE INSERT OR UPDATE ON public.salon_services FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`
- `trg_salon_services_version`: `CREATE TRIGGER trg_salon_services_version BEFORE INSERT OR UPDATE ON public.salon_services FOR EACH ROW EXECUTE FUNCTION fn_salon_enforce_optimistic_version()`

---

### Table: `salon_staff`

- **RLS Enabled**: `true`
- **Columns**: 16

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `full_name` | `text` | NO | `—` |
| `specialty` | `text` | YES | `—` |
| `commission_rate` | `numeric(5,2)` | NO | `40` |
| `color_hex` | `text` | YES | `—` |
| `is_active` | `boolean` | NO | `true` |
| `version` | `integer` | NO | `1` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `salon_staff_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `salon_staff_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `salon_staff_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `salon_staff_pkey` (`p`): `PRIMARY KEY (id)`
- `salon_staff_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `salon_staff_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_salon_staff_audit`: `CREATE TRIGGER trg_salon_staff_audit AFTER INSERT OR DELETE OR UPDATE ON public.salon_staff FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_salon_staff_trace`: `CREATE TRIGGER trg_salon_staff_trace BEFORE INSERT OR UPDATE ON public.salon_staff FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`
- `trg_salon_staff_version`: `CREATE TRIGGER trg_salon_staff_version BEFORE INSERT OR UPDATE ON public.salon_staff FOR EACH ROW EXECUTE FUNCTION fn_salon_enforce_optimistic_version()`

---

### Table: `salon_stylist_payouts`

- **RLS Enabled**: `true`
- **Columns**: 30

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `stylist_id` | `uuid` | YES | `—` |
| `stylist_name` | `text` | NO | `—` |
| `period_label` | `text` | NO | `—` |
| `services_count` | `integer` | NO | `0` |
| `gross_revenue_dzd` | `numeric(12,2)` | NO | `0` |
| `commission_rate` | `numeric(5,2)` | NO | `40` |
| `commission_amount_dzd` | `numeric(12,2)` | NO | `0` |
| `retail_sales_count` | `integer` | NO | `0` |
| `retail_sales_revenue_dzd` | `numeric(12,2)` | NO | `0` |
| `retail_commission_amount_dzd` | `numeric(12,2)` | NO | `0` |
| `retail_commission_rate` | `numeric(5,2)` | NO | `10` |
| `manual_adjustment_dzd` | `numeric(12,2)` | NO | `0` |
| `total_payout_dzd` | `numeric(12,2)` | NO | `0` |
| `status` | `text` | NO | `'Pending'::text` |
| `payment_method` | `text` | YES | `—` |
| `paid_at` | `date` | YES | `—` |
| `notes` | `text` | YES | `—` |
| `payment_id` | `uuid` | YES | `—` |
| `payroll_run_id` | `uuid` | YES | `—` |
| `version` | `integer` | NO | `1` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `salon_stylist_payouts_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `salon_stylist_payouts_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `salon_stylist_payouts_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `salon_stylist_payouts_payroll_run_id_fkey` (`f`): `FOREIGN KEY (payroll_run_id) REFERENCES staff_payroll_runs(id) ON DELETE SET NULL`
- `salon_stylist_payouts_pkey` (`p`): `PRIMARY KEY (id)`
- `salon_stylist_payouts_status_check` (`c`): `CHECK ((status = ANY (ARRAY['Pending'::text, 'Approved'::text, 'Paid'::text, 'Voided'::text])))`
- `salon_stylist_payouts_stylist_id_fkey` (`f`): `FOREIGN KEY (stylist_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `salon_stylist_payouts_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_salon_stylist_payouts_audit`: `CREATE TRIGGER trg_salon_stylist_payouts_audit AFTER INSERT OR DELETE OR UPDATE ON public.salon_stylist_payouts FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_salon_stylist_payouts_trace`: `CREATE TRIGGER trg_salon_stylist_payouts_trace BEFORE INSERT OR UPDATE ON public.salon_stylist_payouts FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`
- `trg_salon_stylist_payouts_version`: `CREATE TRIGGER trg_salon_stylist_payouts_version BEFORE INSERT OR UPDATE ON public.salon_stylist_payouts FOR EACH ROW EXECUTE FUNCTION fn_salon_enforce_optimistic_version()`

---

### Table: `salon_stylist_schedules`

- **RLS Enabled**: `true`
- **Columns**: 15

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | NO | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `staff_name` | `text` | NO | `—` |
| `salon_closing_time` | `text` | NO | `'20:00'::text` |
| `weekly_hours` | `jsonb` | NO | `'{}'::jsonb` |
| `time_off_ranges` | `jsonb` | NO | `'[]'::jsonb` |
| `version` | `integer` | NO | `1` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `salon_stylist_schedules_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `salon_stylist_schedules_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `salon_stylist_schedules_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `salon_stylist_schedules_pkey` (`p`): `PRIMARY KEY (id)`
- `salon_stylist_schedules_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE`

**RLS Policies**

- `salon_stylist_schedules_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_salon_stylist_schedules_audit`: `CREATE TRIGGER trg_salon_stylist_schedules_audit AFTER INSERT OR DELETE OR UPDATE ON public.salon_stylist_schedules FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_salon_stylist_schedules_trace`: `CREATE TRIGGER trg_salon_stylist_schedules_trace BEFORE INSERT OR UPDATE ON public.salon_stylist_schedules FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`
- `trg_salon_stylist_schedules_version`: `CREATE TRIGGER trg_salon_stylist_schedules_version BEFORE INSERT OR UPDATE ON public.salon_stylist_schedules FOR EACH ROW EXECUTE FUNCTION fn_salon_enforce_optimistic_version()`

---

### Table: `salon_workstations`

- **RLS Enabled**: `true`
- **Columns**: 15

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `name` | `text` | NO | `—` |
| `zone` | `text` | NO | `'Main Floor'::text` |
| `status` | `text` | NO | `'Available'::text` |
| `assigned_stylist_name` | `text` | YES | `—` |
| `version` | `integer` | NO | `1` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `salon_workstations_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `salon_workstations_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `salon_workstations_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `salon_workstations_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `salon_workstations_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_salon_workstations_audit`: `CREATE TRIGGER trg_salon_workstations_audit AFTER INSERT OR DELETE OR UPDATE ON public.salon_workstations FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_salon_workstations_trace`: `CREATE TRIGGER trg_salon_workstations_trace BEFORE INSERT OR UPDATE ON public.salon_workstations FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`
- `trg_salon_workstations_version`: `CREATE TRIGGER trg_salon_workstations_version BEFORE INSERT OR UPDATE ON public.salon_workstations FOR EACH ROW EXECUTE FUNCTION fn_salon_enforce_optimistic_version()`

---

### Table: `staff`

- **RLS Enabled**: `true`
- **Columns**: 29

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `auth_user_id` | `uuid` | YES | `—` |
| `full_name` | `text` | NO | `—` |
| `email` | `text` | YES | `—` |
| `role` | `text` | NO | `'staff'::text` |
| `is_active` | `boolean` | NO | `true` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `tenant_id` | `uuid` | YES | `account_id` |
| `business_id` | `uuid` | YES | `—` |
| `branch_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |
| `pin_hash` | `text` | YES | `—` |
| `phone` | `text` | YES | `—` |
| `salary` | `numeric(12,2)` | NO | `0` |
| `payment_day` | `integer` | NO | `1` |
| `ccp_number` | `text` | YES | `—` |
| `ccp_key` | `text` | YES | `—` |
| `bank_rib` | `text` | YES | `—` |
| `payment_method` | `text` | NO | `'cash'::text` |
| `card_id` | `text` | YES | `—` |
| `badge_token` | `text` | YES | `—` |
| `chair_or_studio` | `text` | YES | `—` |
| `service_commission_rate` | `numeric(5,2)` | YES | `—` |
| `retail_commission_rate` | `numeric(5,2)` | YES | `—` |
| `status` | `text` | NO | `'active'::text` |

**Constraints**

- `chk_role` (`c`): `CHECK ((role = ANY (ARRAY['owner'::text, 'manager'::text, 'cashier'::text, 'technician'::text, 'stylist'::text, 'waiter'::text, 'agency_director'::text, 'project_manager'::text, 'creative'::text, 'field_supervisor'::text, 'hr_casting'::text, 'accountant'::text, 'staff'::text])))`
- `fk_staff_account` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `fk_staff_auth_user` (`f`): `FOREIGN KEY (auth_user_id) REFERENCES auth.users(id) ON DELETE SET NULL`
- `staff_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE SET NULL`
- `staff_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `staff_pkey` (`p`): `PRIMARY KEY (id)`
- `uq_staff_auth_user` (`u`): `UNIQUE (auth_user_id)`

**RLS Policies**

- `staff_admin_insert` (**INSERT**, roles: `authenticated`)
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND ( SELECT is_tenant_admin() AS is_tenant_admin) AND ((role <> ALL (ARRAY['owner'::text, 'agency_director'::text])) OR ( SELECT is_tenant_owner() AS is_tenant_owner)))`
- `staff_admin_update` (**UPDATE**, roles: `authenticated`)
  - USING: `((deleted_at IS NULL) AND (account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND ( SELECT is_tenant_admin() AS is_tenant_admin) AND ((role <> ALL (ARRAY['owner'::text, 'agency_director'::text])) OR ( SELECT is_tenant_owner() AS is_tenant_owner)))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND ( SELECT is_tenant_admin() AS is_tenant_admin) AND ((role <> ALL (ARRAY['owner'::text, 'agency_director'::text])) OR ( SELECT is_tenant_owner() AS is_tenant_owner)))`
- `staff_owner_delete` (**DELETE**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND ( SELECT is_tenant_owner() AS is_tenant_owner))`
- `staff_tenant_read` (**SELECT**, roles: `authenticated`)
  - USING: `((deleted_at IS NULL) AND ((auth_user_id = ( SELECT auth.uid() AS uid)) OR ((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND (( SELECT is_tenant_admin() AS is_tenant_admin) OR (branch_id IS NULL) OR can_access_branch(branch_id)))))`

**Triggers**

- `trg_set_updated_at`: `CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.staff FOR EACH ROW EXECUTE FUNCTION set_updated_at()`
- `trg_staff_audit`: `CREATE TRIGGER trg_staff_audit AFTER INSERT OR DELETE OR UPDATE ON public.staff FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`

---

### Table: `staff_attendance_logs`

- **RLS Enabled**: `true`
- **Columns**: 18

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | NO | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `staff_name` | `text` | NO | `—` |
| `staff_role` | `text` | NO | `'Staff'::text` |
| `log_timestamp` | `timestamp with time zone` | NO | `now()` |
| `log_date` | `date` | NO | `CURRENT_DATE` |
| `type` | `text` | NO | `—` |
| `method` | `text` | NO | `'kiosk'::text` |
| `terminal_id` | `text` | YES | `—` |
| `notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `staff_attendance_logs_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `staff_attendance_logs_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `staff_attendance_logs_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `staff_attendance_logs_method_check` (`c`): `CHECK ((method = ANY (ARRAY['pin'::text, 'rfid'::text, 'kiosk'::text, 'manual'::text])))`
- `staff_attendance_logs_pkey` (`p`): `PRIMARY KEY (id)`
- `staff_attendance_logs_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE`
- `staff_attendance_logs_type_check` (`c`): `CHECK ((type = ANY (ARRAY['in'::text, 'out'::text])))`

**RLS Policies**

- `staff_attendance_logs_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_staff_attendance_logs_audit`: `CREATE TRIGGER trg_staff_attendance_logs_audit AFTER INSERT OR DELETE OR UPDATE ON public.staff_attendance_logs FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_staff_attendance_logs_trace`: `CREATE TRIGGER trg_staff_attendance_logs_trace BEFORE INSERT OR UPDATE ON public.staff_attendance_logs FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `staff_branch_assignments`

- **RLS Enabled**: `true`
- **Columns**: 12

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `staff_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `assigned_at` | `timestamp with time zone` | NO | `now()` |
| `account_id` | `uuid` | YES | `—` |
| `business_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `is_primary` | `boolean` | NO | `false` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `fk_sba_branch` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `fk_sba_staff` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE`
- `staff_branch_assignments_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `staff_branch_assignments_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `staff_branch_assignments_pkey` (`p`): `PRIMARY KEY (id)`
- `uq_sba_staff_branch` (`u`): `UNIQUE (staff_id, branch_id)`

**RLS Policies**

- `staff_branch_assignments_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_staff_branch_assignments_audit`: `CREATE TRIGGER trg_staff_branch_assignments_audit AFTER INSERT OR DELETE OR UPDATE ON public.staff_branch_assignments FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_staff_branch_assignments_trace`: `CREATE TRIGGER trg_staff_branch_assignments_trace BEFORE INSERT OR UPDATE ON public.staff_branch_assignments FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `staff_module_permissions`

- **RLS Enabled**: `true`
- **Columns**: 9

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `staff_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `module_id` | `uuid` | NO | `—` |
| `can_view` | `boolean` | NO | `false` |
| `can_edit` | `boolean` | NO | `false` |
| `can_delete` | `boolean` | NO | `false` |
| `can_export` | `boolean` | NO | `false` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |

**Constraints**

- `fk_smp_branch` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `fk_smp_module` (`f`): `FOREIGN KEY (module_id) REFERENCES modules(id) ON DELETE CASCADE`
- `fk_smp_staff` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE`
- `staff_module_permissions_pkey` (`p`): `PRIMARY KEY (id)`
- `uq_smp` (`u`): `UNIQUE (staff_id, branch_id, module_id)`

**RLS Policies**

- `smp_tenant_all` (**ALL**, roles: `authenticated`)
  - USING: `(branch_id IN ( SELECT branches.id    FROM branches   WHERE (branches.account_id = get_auth_account_id())))`

**Triggers**

- `trg_set_updated_at`: `CREATE TRIGGER trg_set_updated_at BEFORE UPDATE ON public.staff_module_permissions FOR EACH ROW EXECUTE FUNCTION set_updated_at()`

---

### Table: `staff_payroll_runs`

- **RLS Enabled**: `true`
- **Columns**: 22

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `category` | `text` | NO | `'membership_session'::text` |
| `period_month` | `integer` | NO | `—` |
| `period_year` | `integer` | NO | `—` |
| `title` | `text` | NO | `—` |
| `status` | `text` | NO | `'draft'::text` |
| `total_gross_cotisable` | `numeric(14,2)` | NO | `0` |
| `total_cnas_salarial` | `numeric(14,2)` | NO | `0` |
| `total_cnas_patronal` | `numeric(14,2)` | NO | `0` |
| `total_irg` | `numeric(14,2)` | NO | `0` |
| `total_net` | `numeric(14,2)` | NO | `0` |
| `slips_count` | `integer` | NO | `0` |
| `approved_at` | `timestamp with time zone` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `staff_payroll_runs_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `staff_payroll_runs_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `staff_payroll_runs_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `staff_payroll_runs_period_month_check` (`c`): `CHECK (((period_month >= 1) AND (period_month <= 12)))`
- `staff_payroll_runs_pkey` (`p`): `PRIMARY KEY (id)`
- `staff_payroll_runs_status_check` (`c`): `CHECK ((status = ANY (ARRAY['draft'::text, 'approved'::text, 'paid'::text])))`

**RLS Policies**

- `staff_payroll_runs_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_staff_payroll_runs_audit`: `CREATE TRIGGER trg_staff_payroll_runs_audit AFTER INSERT OR DELETE OR UPDATE ON public.staff_payroll_runs FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_staff_payroll_runs_trace`: `CREATE TRIGGER trg_staff_payroll_runs_trace BEFORE INSERT OR UPDATE ON public.staff_payroll_runs FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `staff_payroll_slips`

- **RLS Enabled**: `true`
- **Columns**: 40

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | NO | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `payroll_run_id` | `uuid` | NO | `—` |
| `matricule` | `text` | NO | `—` |
| `staff_full_name` | `text` | NO | `—` |
| `role` | `text` | NO | `'Staff'::text` |
| `period_month` | `integer` | NO | `—` |
| `period_year` | `integer` | NO | `—` |
| `period_label` | `text` | NO | `—` |
| `base_salary` | `numeric(12,2)` | NO | `0` |
| `actual_base_salary` | `numeric(12,2)` | NO | `0` |
| `worked_days` | `numeric(5,2)` | NO | `22` |
| `standard_days` | `numeric(5,2)` | NO | `22` |
| `coaching_commission` | `numeric(12,2)` | NO | `0` |
| `primes_cotisables` | `jsonb` | NO | `'[]'::jsonb` |
| `salaire_brut_cotisable` | `numeric(12,2)` | NO | `0` |
| `cnas_salarial` | `numeric(12,2)` | NO | `0` |
| `cnas_patronal` | `numeric(12,2)` | NO | `0` |
| `salaire_brut_imposable` | `numeric(12,2)` | NO | `0` |
| `irg_tax` | `numeric(12,2)` | NO | `0` |
| `primes_non_imposables` | `jsonb` | NO | `'[]'::jsonb` |
| `acomptes_deduits` | `numeric(12,2)` | NO | `0` |
| `autres_retenues` | `numeric(12,2)` | NO | `0` |
| `net_a_payer` | `numeric(12,2)` | NO | `0` |
| `payment_method` | `text` | NO | `'cash'::text` |
| `ccp_number` | `text` | YES | `—` |
| `ccp_key` | `text` | YES | `—` |
| `bank_rib` | `text` | YES | `—` |
| `nss` | `text` | YES | `—` |
| `is_paid` | `boolean` | NO | `false` |
| `paid_date` | `date` | YES | `—` |
| `receipt_number` | `text` | NO | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `staff_payroll_slips_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `staff_payroll_slips_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `staff_payroll_slips_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `staff_payroll_slips_payroll_run_id_fkey` (`f`): `FOREIGN KEY (payroll_run_id) REFERENCES staff_payroll_runs(id) ON DELETE CASCADE`
- `staff_payroll_slips_period_month_check` (`c`): `CHECK (((period_month >= 1) AND (period_month <= 12)))`
- `staff_payroll_slips_pkey` (`p`): `PRIMARY KEY (id)`
- `staff_payroll_slips_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE`

**RLS Policies**

- `staff_payroll_slips_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_staff_payroll_slips_audit`: `CREATE TRIGGER trg_staff_payroll_slips_audit AFTER INSERT OR DELETE OR UPDATE ON public.staff_payroll_slips FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_staff_payroll_slips_trace`: `CREATE TRIGGER trg_staff_payroll_slips_trace BEFORE INSERT OR UPDATE ON public.staff_payroll_slips FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `staff_salary_advances`

- **RLS Enabled**: `true`
- **Columns**: 18

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | NO | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `staff_name` | `text` | NO | `—` |
| `amount_dzd` | `numeric(12,2)` | NO | `0` |
| `date_issued` | `date` | NO | `CURRENT_DATE` |
| `payment_method` | `text` | NO | `'cash'::text` |
| `reason` | `text` | YES | `—` |
| `voucher_number` | `text` | NO | `—` |
| `status` | `text` | NO | `'pending'::text` |
| `deducted_in_period` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `staff_salary_advances_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `staff_salary_advances_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `staff_salary_advances_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `staff_salary_advances_payment_method_check` (`c`): `CHECK ((payment_method = ANY (ARRAY['cash'::text, 'ccp'::text, 'bank_transfer'::text])))`
- `staff_salary_advances_pkey` (`p`): `PRIMARY KEY (id)`
- `staff_salary_advances_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE CASCADE`
- `staff_salary_advances_status_check` (`c`): `CHECK ((status = ANY (ARRAY['pending'::text, 'deducted'::text, 'waived'::text])))`

**RLS Policies**

- `staff_salary_advances_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_staff_salary_advances_audit`: `CREATE TRIGGER trg_staff_salary_advances_audit AFTER INSERT OR DELETE OR UPDATE ON public.staff_salary_advances FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_staff_salary_advances_trace`: `CREATE TRIGGER trg_staff_salary_advances_trace BEFORE INSERT OR UPDATE ON public.staff_salary_advances FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `subscription_plans`

- **RLS Enabled**: `true`
- **Columns**: 13

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `name` | `text` | NO | `—` |
| `tier_rank` | `integer` | NO | `—` |
| `max_businesses` | `integer` | NO | `1` |
| `max_branches` | `integer` | NO | `1` |
| `max_devices` | `integer` | NO | `1` |
| `max_staff` | `integer` | NO | `2` |
| `cross_branch_reports` | `boolean` | NO | `false` |
| `shared_members` | `boolean` | NO | `false` |
| `is_free_tier` | `boolean` | NO | `false` |
| `trial_days` | `integer` | NO | `0` |
| `price_label` | `text` | NO | `'One-Time Cash'::text` |
| `created_at` | `timestamp with time zone` | NO | `now()` |

**Constraints**

- `subscription_plans_name_key` (`u`): `UNIQUE (name)`
- `subscription_plans_pkey` (`p`): `PRIMARY KEY (id)`
- `subscription_plans_tier_rank_key` (`u`): `UNIQUE (tier_rank)`

**RLS Policies**

- `plans_public_read` (**SELECT**, roles: `anon, authenticated`)
  - USING: `true`

---

### Table: `trading_b2b_clients`

- **RLS Enabled**: `true`
- **Columns**: 24

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `company_name` | `text` | NO | `—` |
| `contact_name` | `text` | YES | `—` |
| `phone` | `text` | YES | `—` |
| `email` | `text` | YES | `—` |
| `address` | `text` | YES | `—` |
| `wilaya` | `text` | YES | `—` |
| `rc_number` | `text` | YES | `—` |
| `nif` | `text` | YES | `—` |
| `nis` | `text` | YES | `—` |
| `article_imposition` | `text` | YES | `—` |
| `credit_limit_dzd` | `numeric(14,2)` | NO | `0` |
| `current_balance_dzd` | `numeric(14,2)` | NO | `0` |
| `payment_terms` | `text` | NO | `'Comptant'::text` |
| `notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `trading_b2b_clients_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `trading_b2b_clients_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `trading_b2b_clients_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `trading_b2b_clients_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `trading_b2b_clients_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_trading_b2b_clients_audit`: `CREATE TRIGGER trg_trading_b2b_clients_audit AFTER INSERT OR DELETE OR UPDATE ON public.trading_b2b_clients FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_trading_b2b_clients_trace`: `CREATE TRIGGER trg_trading_b2b_clients_trace BEFORE INSERT OR UPDATE ON public.trading_b2b_clients FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `trading_b2b_suppliers`

- **RLS Enabled**: `true`
- **Columns**: 22

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `supplier_name` | `text` | NO | `—` |
| `contact_name` | `text` | YES | `—` |
| `phone` | `text` | YES | `—` |
| `email` | `text` | YES | `—` |
| `address` | `text` | YES | `—` |
| `wilaya` | `text` | YES | `—` |
| `rc_number` | `text` | YES | `—` |
| `nif` | `text` | YES | `—` |
| `nis` | `text` | YES | `—` |
| `balance_payable_dzd` | `numeric(14,2)` | NO | `0` |
| `lead_time_days` | `integer` | NO | `7` |
| `notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `trading_b2b_suppliers_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `trading_b2b_suppliers_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `trading_b2b_suppliers_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `trading_b2b_suppliers_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `trading_b2b_suppliers_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_trading_b2b_suppliers_audit`: `CREATE TRIGGER trg_trading_b2b_suppliers_audit AFTER INSERT OR DELETE OR UPDATE ON public.trading_b2b_suppliers FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_trading_b2b_suppliers_trace`: `CREATE TRIGGER trg_trading_b2b_suppliers_trace BEFORE INSERT OR UPDATE ON public.trading_b2b_suppliers FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `trading_commercial_doc_items`

- **RLS Enabled**: `true`
- **Columns**: 19

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `commercial_doc_id` | `uuid` | NO | `—` |
| `product_id` | `uuid` | YES | `—` |
| `description` | `text` | NO | `—` |
| `unit` | `text` | NO | `'U'::text` |
| `quantity` | `numeric(12,2)` | NO | `1` |
| `unit_price_ht` | `numeric(12,2)` | NO | `0` |
| `discount_percent` | `numeric(5,2)` | NO | `0` |
| `tva_rate` | `numeric(5,2)` | NO | `19` |
| `total_ht` | `numeric(14,2)` | NO | `0` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `trading_commercial_doc_items_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `trading_commercial_doc_items_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `trading_commercial_doc_items_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `trading_commercial_doc_items_commercial_doc_id_fkey` (`f`): `FOREIGN KEY (commercial_doc_id) REFERENCES trading_commercial_docs(id) ON DELETE CASCADE`
- `trading_commercial_doc_items_pkey` (`p`): `PRIMARY KEY (id)`
- `trading_commercial_doc_items_product_id_fkey` (`f`): `FOREIGN KEY (product_id) REFERENCES trading_products(id) ON DELETE SET NULL`

**RLS Policies**

- `trading_commercial_doc_items_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_trading_commercial_doc_items_audit`: `CREATE TRIGGER trg_trading_commercial_doc_items_audit AFTER INSERT OR DELETE OR UPDATE ON public.trading_commercial_doc_items FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_trading_commercial_doc_items_trace`: `CREATE TRIGGER trg_trading_commercial_doc_items_trace BEFORE INSERT OR UPDATE ON public.trading_commercial_doc_items FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `trading_commercial_docs`

- **RLS Enabled**: `true`
- **Columns**: 29

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `doc_type` | `text` | NO | `—` |
| `doc_number` | `text` | NO | `—` |
| `doc_date` | `date` | NO | `CURRENT_DATE` |
| `due_date` | `date` | YES | `—` |
| `client_id` | `uuid` | YES | `—` |
| `client_name` | `text` | NO | `—` |
| `depot_id` | `uuid` | YES | `—` |
| `status` | `text` | NO | `'Draft'::text` |
| `payment_method` | `text` | NO | `'Virement'::text` |
| `payment_status` | `text` | NO | `'Unpaid'::text` |
| `total_ht` | `numeric(14,2)` | NO | `0` |
| `total_tva` | `numeric(14,2)` | NO | `0` |
| `timbre_fiscal` | `numeric(12,2)` | NO | `0` |
| `total_ttc` | `numeric(14,2)` | NO | `0` |
| `paid_amount` | `numeric(14,2)` | NO | `0` |
| `linked_doc_id` | `uuid` | YES | `—` |
| `linked_doc_number` | `text` | YES | `—` |
| `items` | `jsonb` | NO | `'[]'::jsonb` |
| `notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `trading_commercial_docs_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `trading_commercial_docs_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `trading_commercial_docs_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `trading_commercial_docs_client_id_fkey` (`f`): `FOREIGN KEY (client_id) REFERENCES trading_b2b_clients(id) ON DELETE SET NULL`
- `trading_commercial_docs_depot_id_fkey` (`f`): `FOREIGN KEY (depot_id) REFERENCES trading_warehouses(id) ON DELETE SET NULL`
- `trading_commercial_docs_doc_type_check` (`c`): `CHECK ((doc_type = ANY (ARRAY['devis'::text, 'commande'::text, 'bl'::text, 'facture'::text, 'avoir'::text])))`
- `trading_commercial_docs_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `trading_commercial_docs_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_trading_commercial_docs_audit`: `CREATE TRIGGER trg_trading_commercial_docs_audit AFTER INSERT OR DELETE OR UPDATE ON public.trading_commercial_docs FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_trading_commercial_docs_trace`: `CREATE TRIGGER trg_trading_commercial_docs_trace BEFORE INSERT OR UPDATE ON public.trading_commercial_docs FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `trading_products`

- **RLS Enabled**: `true`
- **Columns**: 21

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `sku` | `text` | NO | `—` |
| `name` | `text` | NO | `—` |
| `category` | `text` | NO | `'Wholesale'::text` |
| `unit` | `text` | NO | `'U'::text` |
| `purchase_price_ht` | `numeric(12,2)` | NO | `0` |
| `selling_price_ht` | `numeric(12,2)` | NO | `0` |
| `tva_rate` | `numeric(5,2)` | NO | `19` |
| `stock_quantity` | `numeric(12,2)` | NO | `0` |
| `min_stock_alert` | `numeric(12,2)` | NO | `10` |
| `depot_id` | `uuid` | YES | `—` |
| `is_active` | `boolean` | NO | `true` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `trading_products_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `trading_products_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `trading_products_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `trading_products_depot_id_fkey` (`f`): `FOREIGN KEY (depot_id) REFERENCES trading_warehouses(id) ON DELETE SET NULL`
- `trading_products_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `trading_products_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_trading_products_audit`: `CREATE TRIGGER trg_trading_products_audit AFTER INSERT OR DELETE OR UPDATE ON public.trading_products FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_trading_products_trace`: `CREATE TRIGGER trg_trading_products_trace BEFORE INSERT OR UPDATE ON public.trading_products FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `trading_purchase_doc_items`

- **RLS Enabled**: `true`
- **Columns**: 18

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `purchase_doc_id` | `uuid` | NO | `—` |
| `product_id` | `uuid` | YES | `—` |
| `description` | `text` | NO | `—` |
| `unit` | `text` | NO | `'U'::text` |
| `ordered_qty` | `numeric(12,2)` | NO | `1` |
| `received_qty` | `numeric(12,2)` | NO | `0` |
| `unit_cost_ht` | `numeric(12,2)` | NO | `0` |
| `total_ht` | `numeric(14,2)` | NO | `0` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `trading_purchase_doc_items_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `trading_purchase_doc_items_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `trading_purchase_doc_items_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `trading_purchase_doc_items_pkey` (`p`): `PRIMARY KEY (id)`
- `trading_purchase_doc_items_product_id_fkey` (`f`): `FOREIGN KEY (product_id) REFERENCES trading_products(id) ON DELETE SET NULL`
- `trading_purchase_doc_items_purchase_doc_id_fkey` (`f`): `FOREIGN KEY (purchase_doc_id) REFERENCES trading_purchase_docs(id) ON DELETE CASCADE`

**RLS Policies**

- `trading_purchase_doc_items_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_trading_purchase_doc_items_audit`: `CREATE TRIGGER trg_trading_purchase_doc_items_audit AFTER INSERT OR DELETE OR UPDATE ON public.trading_purchase_doc_items FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_trading_purchase_doc_items_trace`: `CREATE TRIGGER trg_trading_purchase_doc_items_trace BEFORE INSERT OR UPDATE ON public.trading_purchase_doc_items FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `trading_purchase_docs`

- **RLS Enabled**: `true`
- **Columns**: 27

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `doc_type` | `text` | NO | `—` |
| `doc_number` | `text` | NO | `—` |
| `doc_date` | `date` | NO | `CURRENT_DATE` |
| `expected_delivery_date` | `date` | YES | `—` |
| `actual_delivery_date` | `date` | YES | `—` |
| `supplier_id` | `uuid` | YES | `—` |
| `supplier_name` | `text` | NO | `—` |
| `depot_id` | `uuid` | YES | `—` |
| `depot_name` | `text` | YES | `—` |
| `status` | `text` | NO | `'Draft'::text` |
| `total_ht` | `numeric(14,2)` | NO | `0` |
| `total_tva` | `numeric(14,2)` | NO | `0` |
| `total_ttc` | `numeric(14,2)` | NO | `0` |
| `linked_po_id` | `uuid` | YES | `—` |
| `linked_po_number` | `text` | YES | `—` |
| `items` | `jsonb` | NO | `'[]'::jsonb` |
| `notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `trading_purchase_docs_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `trading_purchase_docs_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `trading_purchase_docs_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `trading_purchase_docs_depot_id_fkey` (`f`): `FOREIGN KEY (depot_id) REFERENCES trading_warehouses(id) ON DELETE SET NULL`
- `trading_purchase_docs_doc_type_check` (`c`): `CHECK ((doc_type = ANY (ARRAY['da'::text, 'po'::text, 'br'::text, 'facture_achat'::text])))`
- `trading_purchase_docs_pkey` (`p`): `PRIMARY KEY (id)`
- `trading_purchase_docs_supplier_id_fkey` (`f`): `FOREIGN KEY (supplier_id) REFERENCES trading_b2b_suppliers(id) ON DELETE SET NULL`

**RLS Policies**

- `trading_purchase_docs_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_trading_purchase_docs_audit`: `CREATE TRIGGER trg_trading_purchase_docs_audit AFTER INSERT OR DELETE OR UPDATE ON public.trading_purchase_docs FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_trading_purchase_docs_trace`: `CREATE TRIGGER trg_trading_purchase_docs_trace BEFORE INSERT OR UPDATE ON public.trading_purchase_docs FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `trading_staff`

- **RLS Enabled**: `true`
- **Columns**: 13

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `full_name` | `text` | NO | `—` |
| `role` | `text` | NO | `'Commercial'::text` |
| `is_active` | `boolean` | NO | `true` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `trading_staff_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `trading_staff_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `trading_staff_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `trading_staff_pkey` (`p`): `PRIMARY KEY (id)`
- `trading_staff_staff_id_fkey` (`f`): `FOREIGN KEY (staff_id) REFERENCES staff(id) ON DELETE SET NULL`

**RLS Policies**

- `trading_staff_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_trading_staff_audit`: `CREATE TRIGGER trg_trading_staff_audit AFTER INSERT OR DELETE OR UPDATE ON public.trading_staff FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_trading_staff_trace`: `CREATE TRIGGER trg_trading_staff_trace BEFORE INSERT OR UPDATE ON public.trading_staff FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `trading_stock_voucher_items`

- **RLS Enabled**: `true`
- **Columns**: 16

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `voucher_id` | `uuid` | NO | `—` |
| `product_id` | `uuid` | YES | `—` |
| `product_name` | `text` | NO | `—` |
| `quantity` | `numeric(12,2)` | NO | `0` |
| `unit_cost_dzd` | `numeric(12,2)` | NO | `0` |
| `unit` | `text` | NO | `'U'::text` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `trading_stock_voucher_items_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `trading_stock_voucher_items_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `trading_stock_voucher_items_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `trading_stock_voucher_items_pkey` (`p`): `PRIMARY KEY (id)`
- `trading_stock_voucher_items_product_id_fkey` (`f`): `FOREIGN KEY (product_id) REFERENCES trading_products(id) ON DELETE SET NULL`
- `trading_stock_voucher_items_voucher_id_fkey` (`f`): `FOREIGN KEY (voucher_id) REFERENCES trading_stock_vouchers(id) ON DELETE CASCADE`

**RLS Policies**

- `trading_stock_voucher_items_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_trading_stock_voucher_items_audit`: `CREATE TRIGGER trg_trading_stock_voucher_items_audit AFTER INSERT OR DELETE OR UPDATE ON public.trading_stock_voucher_items FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_trading_stock_voucher_items_trace`: `CREATE TRIGGER trg_trading_stock_voucher_items_trace BEFORE INSERT OR UPDATE ON public.trading_stock_voucher_items FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `trading_stock_vouchers`

- **RLS Enabled**: `true`
- **Columns**: 22

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `voucher_number` | `text` | NO | `—` |
| `voucher_type` | `text` | NO | `—` |
| `voucher_date` | `date` | NO | `CURRENT_DATE` |
| `depot_source_id` | `uuid` | YES | `—` |
| `depot_source_name` | `text` | YES | `—` |
| `depot_dest_id` | `uuid` | YES | `—` |
| `depot_dest_name` | `text` | YES | `—` |
| `reason` | `text` | NO | `—` |
| `operator_name` | `text` | YES | `—` |
| `total_valuation_dzd` | `numeric(14,2)` | NO | `0` |
| `items` | `jsonb` | NO | `'[]'::jsonb` |
| `notes` | `text` | YES | `—` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `trading_stock_vouchers_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `trading_stock_vouchers_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `trading_stock_vouchers_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `trading_stock_vouchers_depot_dest_id_fkey` (`f`): `FOREIGN KEY (depot_dest_id) REFERENCES trading_warehouses(id) ON DELETE SET NULL`
- `trading_stock_vouchers_depot_source_id_fkey` (`f`): `FOREIGN KEY (depot_source_id) REFERENCES trading_warehouses(id) ON DELETE SET NULL`
- `trading_stock_vouchers_pkey` (`p`): `PRIMARY KEY (id)`
- `trading_stock_vouchers_voucher_type_check` (`c`): `CHECK ((voucher_type = ANY (ARRAY['entree'::text, 'sortie'::text, 'transfert'::text, 'inventaire'::text])))`

**RLS Policies**

- `trading_stock_vouchers_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_trading_stock_vouchers_audit`: `CREATE TRIGGER trg_trading_stock_vouchers_audit AFTER INSERT OR DELETE OR UPDATE ON public.trading_stock_vouchers FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_trading_stock_vouchers_trace`: `CREATE TRIGGER trg_trading_stock_vouchers_trace BEFORE INSERT OR UPDATE ON public.trading_stock_vouchers FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

### Table: `trading_warehouses`

- **RLS Enabled**: `true`
- **Columns**: 17

| Column | Type | Nullable | Default |
| --- | --- | --- | --- |
| `id` | `uuid` | NO | `gen_random_uuid()` |
| `account_id` | `uuid` | NO | `—` |
| `business_id` | `uuid` | NO | `—` |
| `branch_id` | `uuid` | NO | `—` |
| `staff_id` | `uuid` | YES | `—` |
| `updated_by_staff_id` | `uuid` | YES | `—` |
| `device_id` | `text` | YES | `—` |
| `code` | `text` | NO | `—` |
| `name` | `text` | NO | `—` |
| `wilaya` | `text` | YES | `—` |
| `address` | `text` | YES | `—` |
| `manager_name` | `text` | YES | `—` |
| `capacity_pallets` | `integer` | NO | `100` |
| `is_default` | `boolean` | NO | `false` |
| `created_at` | `timestamp with time zone` | NO | `now()` |
| `updated_at` | `timestamp with time zone` | NO | `now()` |
| `deleted_at` | `timestamp with time zone` | YES | `—` |

**Constraints**

- `trading_warehouses_account_id_fkey` (`f`): `FOREIGN KEY (account_id) REFERENCES accounts(id) ON DELETE CASCADE`
- `trading_warehouses_branch_id_fkey` (`f`): `FOREIGN KEY (branch_id) REFERENCES branches(id) ON DELETE CASCADE`
- `trading_warehouses_business_id_fkey` (`f`): `FOREIGN KEY (business_id) REFERENCES businesses(id) ON DELETE CASCADE`
- `trading_warehouses_pkey` (`p`): `PRIMARY KEY (id)`

**RLS Policies**

- `trading_warehouses_tenant_isolated` (**ALL**, roles: `authenticated`)
  - USING: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id) AND (deleted_at IS NULL))`
  - WITH CHECK: `((account_id = ( SELECT get_auth_account_id() AS get_auth_account_id)) AND can_access_branch(branch_id))`

**Triggers**

- `trg_trading_warehouses_audit`: `CREATE TRIGGER trg_trading_warehouses_audit AFTER INSERT OR DELETE OR UPDATE ON public.trading_warehouses FOR EACH ROW EXECUTE FUNCTION fn_audit_log_mutation()`
- `trg_trading_warehouses_trace`: `CREATE TRIGGER trg_trading_warehouses_trace BEFORE INSERT OR UPDATE ON public.trading_warehouses FOR EACH ROW EXECUTE FUNCTION fn_enforce_traceability_envelope()`

---

## Functions & RPCs

### Function / RPC: `admin_activate_account`

- **Kind**: `f`
- **Arguments**: `p_email text, p_tier_rank integer, p_admin_secret text, p_notes text`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.admin_activate_account(p_email text, p_tier_rank integer, p_admin_secret text DEFAULT NULL::text, p_notes text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_expected_secret text := NULLIF(current_setting('app.admin_secret', true), '');
  v_caller_role text := COALESCE(current_setting('request.jwt.claim.role', true), '');
  v_account_id uuid;
  v_plan record;
  v_now timestamptz := now();
BEGIN
  IF v_caller_role <> 'service_role' AND (
    v_expected_secret IS NULL OR p_admin_secret IS DISTINCT FROM v_expected_secret
  ) THEN
    RETURN jsonb_build_object('success', false, 'error', 'UNAUTHORIZED_ADMIN_OPERATION');
  END IF;

  SELECT id INTO v_account_id
  FROM public.accounts
  WHERE LOWER(TRIM(email)) = LOWER(TRIM(p_email))
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'ACCOUNT_NOT_FOUND');
  END IF;

  SELECT * INTO v_plan
  FROM public.subscription_plans
  WHERE tier_rank = p_tier_rank
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_TIER_RANK');
  END IF;

  INSERT INTO public.account_subscriptions (
    account_id, plan_id, status, is_lifetime, trial_ends_at, created_at, updated_at
  ) VALUES (
    v_account_id, v_plan.id, 'active', true, NULL, v_now, v_now
  )
  ON CONFLICT (account_id) DO UPDATE
    SET plan_id = EXCLUDED.plan_id,
        status = 'active',
        is_lifetime = true,
        trial_ends_at = NULL,
        updated_at = v_now;

  RETURN jsonb_build_object(
    'success', true,
    'account_id', v_account_id,
    'plan_name', v_plan.name,
    'tier_rank', p_tier_rank
  );
END;
$function$

```

---

### Function / RPC: `can_access_branch`

- **Kind**: `f`
- **Arguments**: `p_branch_id uuid`
- **Returns**: `boolean`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.can_access_branch(p_branch_id uuid)
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT
    p_branch_id IS NOT NULL AND (
      EXISTS (
        SELECT 1 FROM public.branches b
        WHERE b.id = p_branch_id
          AND b.account_id = (SELECT auth.uid())
          AND b.is_active = true
      )
      OR EXISTS (
        SELECT 1
        FROM public.staff s
        JOIN public.branches b ON b.account_id = s.account_id
        WHERE b.id = p_branch_id
          AND b.is_active = true
          AND s.auth_user_id = (SELECT auth.uid())
          AND s.is_active = true
          AND s.deleted_at IS NULL
          AND (
            s.role IN ('owner', 'agency_director')
            OR s.branch_id = p_branch_id
            OR EXISTS (
              SELECT 1 FROM public.staff_branch_assignments sba
              WHERE sba.staff_id = s.id AND sba.branch_id = p_branch_id AND sba.deleted_at IS NULL
            )
          )
      )
    );
$function$

```

---

### Function / RPC: `cancel_salon_appointment_with_deposit`

- **Kind**: `f`
- **Arguments**: `p_appointment_id uuid, p_cancelled_at timestamp with time zone, p_new_status text`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.cancel_salon_appointment_with_deposit(
  p_appointment_id uuid,
  p_cancelled_at timestamptz DEFAULT now(),
  p_new_status text DEFAULT 'Cancelled'::text
)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_apt record;
  v_next_status text;
  v_cutoff_hours integer;
  v_apt_start timestamptz;
  v_hours_before numeric;
  v_next_deposit_status text;
  v_refund_centimes bigint := 0;
BEGIN
  v_next_status := CASE WHEN p_new_status = 'NoShow' THEN 'NoShow' ELSE 'Cancelled' END;

  SELECT * INTO v_apt
  FROM public.salon_appointments
  WHERE id = p_appointment_id
    AND deleted_at IS NULL
  FOR UPDATE;

  IF NOT FOUND OR NOT public.can_access_branch(v_apt.branch_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'APPOINTMENT_NOT_FOUND_OR_UNAUTHORIZED');
  END IF;

  v_cutoff_hours := COALESCE(v_apt.cancellation_cutoff_hours, 24);
  v_next_deposit_status := COALESCE(v_apt.deposit_status, 'none');

  IF COALESCE(v_apt.deposit_centimes, 0) > 0 AND v_next_deposit_status IN ('paid', 'held') THEN
    IF v_next_status = 'NoShow' THEN
      v_next_deposit_status := 'forfeited';
      v_refund_centimes := 0;
    ELSE
      v_apt_start := (v_apt.appointment_date::text || ' ' || COALESCE(NULLIF(btrim(v_apt.start_time), ''), '09:00'))::timestamptz;
      v_hours_before := EXTRACT(EPOCH FROM (v_apt_start - COALESCE(p_cancelled_at, now()))) / 3600.0;
      IF v_hours_before >= v_cutoff_hours THEN
        v_next_deposit_status := 'refunded';
        v_refund_centimes := v_apt.deposit_centimes;
      ELSE
        v_next_deposit_status := 'forfeited';
        v_refund_centimes := 0;
      END IF;
    END IF;
  END IF;

  UPDATE public.salon_appointments
  SET status = v_next_status,
      deposit_status = v_next_deposit_status,
      refunded_deposit_centimes = v_refund_centimes,
      updated_at = now(),
      updated_by_staff_id = public.get_auth_staff_id()
  WHERE id = v_apt.id;

  RETURN jsonb_build_object(
    'success', true,
    'appointmentId', v_apt.id,
    'status', v_next_status,
    'depositStatus', v_next_deposit_status,
    'refundedDepositCentimes', v_refund_centimes
  );
END;
$function$
```

---

### Function / RPC: `check_device_registration`

- **Kind**: `f`
- **Arguments**: `p_hardware_id text`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.check_device_registration(p_hardware_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_device record;
BEGIN
    SELECT d.id AS device_id, d.account_id, d.branch_id, d.label,
           d.is_active, a.is_active AS account_is_active
    INTO v_device
    FROM public.devices d
    JOIN public.accounts a ON a.id = d.account_id
    WHERE d.hardware_id = p_hardware_id
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('is_registered', false);
    END IF;

    UPDATE public.devices SET last_seen_at = now() WHERE hardware_id = p_hardware_id;

    RETURN jsonb_build_object(
        'is_registered',     true,
        'is_active',         v_device.is_active,
        'account_is_active', v_device.account_is_active,
        'device_id',         v_device.device_id,
        'account_id',        v_device.account_id,
        'branch_id',         v_device.branch_id,
        'label',             v_device.label
    );
END;
$function$

```

---

### Function / RPC: `check_subscription_status`

- **Kind**: `f`
- **Arguments**: `p_hardware_id text`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.check_subscription_status(p_hardware_id text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_device         record;
    v_sub            record;
    v_now            timestamptz := now();
    v_days_remaining integer;
    v_result_status  text;
BEGIN
    SELECT d.account_id INTO v_device
    FROM public.devices d
    WHERE d.hardware_id = p_hardware_id AND d.is_active = true
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('status', 'device_not_found');
    END IF;

    SELECT sub.status, sub.is_lifetime, sub.trial_ends_at, sub.current_period_end,
           sub.grace_ends_at, pl.name AS plan_name, pl.tier_rank,
           pl.max_businesses, pl.max_branches, pl.max_devices, pl.max_staff,
           pl.cross_branch_reports, pl.shared_members
    INTO v_sub
    FROM public.account_subscriptions sub
    JOIN public.subscription_plans pl ON pl.id = sub.plan_id
    WHERE sub.account_id = v_device.account_id
    LIMIT 1;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('status', 'no_subscription');
    END IF;

    IF v_sub.is_lifetime THEN
        v_result_status  := 'active';
        v_days_remaining := NULL;
    ELSIF v_sub.status = 'trialing' THEN
        IF v_sub.trial_ends_at IS NOT NULL AND v_sub.trial_ends_at > v_now THEN
            v_result_status  := 'trialing';
            -- FIX: CEIL so last few hours still shows 1 day, not 0
            v_days_remaining := CEIL(
                EXTRACT(EPOCH FROM (v_sub.trial_ends_at - v_now)) / 86400.0
            )::integer;
        ELSIF v_sub.grace_ends_at IS NOT NULL AND v_sub.grace_ends_at > v_now THEN
            v_result_status  := 'grace_period';
            v_days_remaining := CEIL(
                EXTRACT(EPOCH FROM (v_sub.grace_ends_at - v_now)) / 86400.0
            )::integer;
        ELSE
            v_result_status  := 'expired';
            v_days_remaining := 0;
            UPDATE public.account_subscriptions
               SET status = 'expired', updated_at = v_now
             WHERE account_id = v_device.account_id AND status != 'expired';
        END IF;
    ELSE
        v_result_status  := v_sub.status;
        v_days_remaining := NULL;
    END IF;

    RETURN jsonb_build_object(
        'status',               v_result_status,
        'is_lifetime',          v_sub.is_lifetime,
        'plan_name',            v_sub.plan_name,
        'tier_rank',            v_sub.tier_rank,
        'days_remaining',       v_days_remaining,
        'trial_ends_at',        v_sub.trial_ends_at,
        'max_businesses',       v_sub.max_businesses,
        'max_branches',         v_sub.max_branches,
        'max_devices',          v_sub.max_devices,
        'max_staff',            v_sub.max_staff,
        'cross_branch_reports', v_sub.cross_branch_reports,
        'shared_members',       v_sub.shared_members
    );
END;
$function$

```

---

### Function / RPC: `create_branch`

- **Kind**: `f`
- **Arguments**: `p_account_id uuid, p_business_id uuid, p_name text, p_address text, p_phone text`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.create_branch(p_account_id uuid, p_business_id uuid, p_name text, p_address text DEFAULT NULL::text, p_phone text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_branch_id uuid;
  v_count int;
  v_auth_acc uuid := public.get_auth_account_id();
BEGIN
  IF v_auth_acc IS NULL OR v_auth_acc <> p_account_id OR NOT public.is_tenant_admin() THEN
    RETURN jsonb_build_object('success', false, 'error', 'UNAUTHORIZED');
  END IF;

  SELECT count(*) + 1 INTO v_count FROM public.branches WHERE business_id = p_business_id;
  INSERT INTO public.branches (account_id, business_id, name, code, address, phone, is_main_branch)
  VALUES (p_account_id, p_business_id, p_name, 'BR-' || lpad(v_count::text, 2, '0'), p_address, p_phone, false)
  RETURNING id INTO v_branch_id;

  RETURN jsonb_build_object('success', true, 'branch_id', v_branch_id);
END;
$function$

```

---

### Function / RPC: `create_business`

- **Kind**: `f`
- **Arguments**: `p_account_id uuid, p_name text, p_category text, p_address text, p_phone text`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.create_business(p_account_id uuid, p_name text, p_category text DEFAULT 'pos_inventory'::text, p_address text DEFAULT NULL::text, p_phone text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_business_id uuid;
  v_auth_acc uuid := public.get_auth_account_id();
BEGIN
  IF v_auth_acc IS NULL OR v_auth_acc <> p_account_id OR NOT public.is_tenant_owner() THEN
    RETURN jsonb_build_object('success', false, 'error', 'UNAUTHORIZED');
  END IF;

  INSERT INTO public.businesses (account_id, name, display_name, category, address, phone)
  VALUES (p_account_id, p_name, p_name, p_category, p_address, p_phone)
  RETURNING id INTO v_business_id;

  RETURN jsonb_build_object('success', true, 'business_id', v_business_id);
END;
$function$

```

---

### Function / RPC: `fn_agri_validate_harvest_dar`

- **Kind**: `f`
- **Arguments**: `(none)`
- **Returns**: `trigger`
- **Security Definer**: `false`

```sql
CREATE OR REPLACE FUNCTION public.fn_agri_validate_harvest_dar()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_blocked_until date;
BEGIN
  SELECT MAX(t.withholding_until_date) INTO v_blocked_until
  FROM public.agri_treatments t
  WHERE t.parcel_id = NEW.parcel_id
    AND t.target_type = 'crop'
    AND t.deleted_at IS NULL
    AND t.withholding_until_date > NEW.harvest_date;

  IF v_blocked_until IS NOT NULL THEN
    RAISE EXCEPTION 'AGRI_DAR_VIOLATION: Harvest blocked until % due to active phytosanitary DAR withholding period.', v_blocked_until;
  END IF;

  RETURN NEW;
END;
$function$

```

---

### Function / RPC: `fn_agri_validate_milking_withholding`

- **Kind**: `f`
- **Arguments**: `(none)`
- **Returns**: `trigger`
- **Security Definer**: `false`

```sql
CREATE OR REPLACE FUNCTION public.fn_agri_validate_milking_withholding()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_until date;
BEGIN
  IF NEW.animal_id IS NOT NULL THEN
    SELECT antibiotic_withholding_until INTO v_until
    FROM public.agri_livestock
    WHERE id = NEW.animal_id AND deleted_at IS NULL;

    IF v_until IS NOT NULL AND NEW.milking_date < v_until THEN
      NEW.is_tank_approved := false;
      NEW.is_discarded := true;
    END IF;
  END IF;
  RETURN NEW;
END;
$function$

```

---

### Function / RPC: `fn_agri_validate_treatment`

- **Kind**: `f`
- **Arguments**: `(none)`
- **Returns**: `trigger`
- **Security Definer**: `false`

```sql
CREATE OR REPLACE FUNCTION public.fn_agri_validate_treatment()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  NEW.withholding_until_date := NEW.application_date + GREATEST(0, COALESCE(NEW.dar_days, 0));

  IF NEW.target_type = 'livestock' AND NEW.animal_id IS NOT NULL AND NEW.dar_days > 0 THEN
    UPDATE public.agri_livestock
    SET health_status = 'UnderTreatment',
        antibiotic_withholding_until = GREATEST(
          COALESCE(antibiotic_withholding_until, NEW.withholding_until_date),
          NEW.withholding_until_date
        ),
        updated_at = now()
    WHERE id = NEW.animal_id;
  END IF;

  RETURN NEW;
END;
$function$

```

---

### Function / RPC: `fn_audit_log_mutation`

- **Kind**: `f`
- **Arguments**: `(none)`
- **Returns**: `trigger`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.fn_audit_log_mutation()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_row jsonb;
  v_old jsonb;
  v_action text;
  v_acc_id uuid;
  v_biz_id uuid;
  v_br_id uuid;
  v_rec_id uuid;
  v_dev_id text;
BEGIN
  IF TG_OP = 'INSERT' THEN
    v_row := to_jsonb(NEW);
    v_old := NULL;
    v_action := 'INSERT';
  ELSIF TG_OP = 'UPDATE' THEN
    v_row := to_jsonb(NEW);
    v_old := to_jsonb(OLD);
    IF (v_old->>'deleted_at') IS NULL AND (v_row->>'deleted_at') IS NOT NULL THEN
      v_action := 'SOFT_DELETE';
    ELSE
      v_action := 'UPDATE';
    END IF;
  ELSE
    v_row := NULL;
    v_old := to_jsonb(OLD);
    v_action := 'DELETE';
  END IF;

  v_acc_id := COALESCE(
    NULLIF(COALESCE(v_row, v_old)->>'account_id', '')::uuid,
    CASE WHEN TG_TABLE_NAME = 'accounts' THEN NULLIF(COALESCE(v_row, v_old)->>'id', '')::uuid ELSE NULL END,
    public.get_auth_account_id()
  );
  IF v_acc_id IS NULL THEN
    RETURN COALESCE(NEW, OLD);
  END IF;

  BEGIN
    v_biz_id := NULLIF(COALESCE(v_row, v_old)->>'business_id', '')::uuid;
  EXCEPTION WHEN OTHERS THEN
    v_biz_id := NULL;
  END;

  BEGIN
    v_br_id := NULLIF(COALESCE(v_row, v_old)->>'branch_id', '')::uuid;
  EXCEPTION WHEN OTHERS THEN
    v_br_id := NULL;
  END;

  BEGIN
    v_rec_id := NULLIF(COALESCE(v_row, v_old)->>'id', '')::uuid;
  EXCEPTION WHEN OTHERS THEN
    v_rec_id := NULL;
  END;

  v_dev_id := COALESCE(v_row, v_old)->>'device_id';

  INSERT INTO public.immutable_audit_logs (
    account_id, business_id, branch_id,
    actor_auth_id, actor_staff_id, device_id,
    table_name, record_id, action, old_data, new_data
  ) VALUES (
    v_acc_id, v_biz_id, v_br_id,
    auth.uid(), public.get_auth_staff_id(), v_dev_id,
    TG_TABLE_NAME, v_rec_id, v_action, v_old, v_row
  );

  RETURN COALESCE(NEW, OLD);
END;
$function$

```

---

### Function / RPC: `fn_enforce_traceability_envelope`

- **Kind**: `f`
- **Arguments**: `(none)`
- **Returns**: `trigger`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.fn_enforce_traceability_envelope()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_business_id uuid;
  v_account_id  uuid;
  v_staff_id    uuid;
BEGIN
  IF NEW.branch_id IS NOT NULL THEN
    SELECT b.business_id, b.account_id
      INTO v_business_id, v_account_id
    FROM public.branches b
    WHERE b.id = NEW.branch_id
    LIMIT 1;

    IF v_business_id IS NOT NULL THEN
      NEW.business_id := COALESCE(NEW.business_id, v_business_id);
    END IF;
    IF v_account_id IS NOT NULL THEN
      NEW.account_id := COALESCE(NEW.account_id, v_account_id);
    END IF;
  END IF;

  NEW.account_id := COALESCE(NEW.account_id, public.get_auth_account_id());
  v_staff_id := public.get_auth_staff_id();

  IF TG_OP = 'INSERT' THEN
    NEW.staff_id := COALESCE(NEW.staff_id, v_staff_id);
    NEW.created_at := COALESCE(NEW.created_at, now());
    NEW.updated_at := COALESCE(NEW.updated_at, now());
  ELSE
    NEW.updated_by_staff_id := COALESCE(NEW.updated_by_staff_id, v_staff_id, NEW.staff_id);
    NEW.updated_at := now();
  END IF;

  RETURN NEW;
END;
$function$

```

---

### Function / RPC: `fn_rental_check_booking_overlap`

- **Kind**: `f`
- **Arguments**: `(none)`
- **Returns**: `trigger`
- **Security Definer**: `false`

```sql
CREATE OR REPLACE FUNCTION public.fn_rental_check_booking_overlap()
 RETURNS trigger
 LANGUAGE plpgsql
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF NEW.deleted_at IS NOT NULL OR NEW.status IN ('Cancelled', 'CheckedOut') THEN
    RETURN NEW;
  END IF;

  IF NEW.end_date_time <= NEW.start_date_time THEN
    RAISE EXCEPTION 'INVALID_RENTAL_WINDOW: end_date_time must be after start_date_time';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM public.rental_bookings b
    WHERE b.id <> NEW.id
      AND b.unit_id = NEW.unit_id
      AND b.branch_id = NEW.branch_id
      AND b.deleted_at IS NULL
      AND b.status NOT IN ('Cancelled', 'CheckedOut')
      AND tstzrange(b.start_date_time, b.end_date_time, '[)')
          && tstzrange(NEW.start_date_time, NEW.end_date_time, '[)')
  ) THEN
    RAISE EXCEPTION 'RENTAL_DOUBLE_BOOKING: Unit % already reserved for overlapping time window.', NEW.unit_name;
  END IF;

  RETURN NEW;
END;
$function$

```

---

### Function / RPC: `fn_salon_enforce_optimistic_version`

- **Kind**: `f`
- **Arguments**: `(none)`
- **Returns**: `trigger`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.fn_salon_enforce_optimistic_version()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
BEGIN
  IF TG_OP = 'INSERT' THEN
    NEW.version := COALESCE(NEW.version, 1);
    RETURN NEW;
  END IF;

  IF OLD.deleted_at IS DISTINCT FROM NEW.deleted_at THEN
    NEW.version := COALESCE(OLD.version, 1) + 1;
    RETURN NEW;
  END IF;

  IF NEW.version IS NOT NULL AND NEW.version IS DISTINCT FROM OLD.version THEN
    RAISE EXCEPTION 'CONFLICT_STALE_VERSION: expected version %, current server version %',
      NEW.version, OLD.version
      USING ERRCODE = '40001';
  END IF;

  NEW.version := COALESCE(OLD.version, 1) + 1;
  RETURN NEW;
END;
$function$
```

---

### Function / RPC: `fn_sync_resolve_branch_hierarchy`

- **Kind**: `f`
- **Arguments**: `(none)`
- **Returns**: `trigger`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.fn_sync_resolve_branch_hierarchy()
 RETURNS trigger
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_business_id uuid;
    v_account_id  uuid;
BEGIN
    IF NEW.branch_id IS NOT NULL THEN
        SELECT business_id, account_id INTO v_business_id, v_account_id
        FROM public.branches
        WHERE id = NEW.branch_id;

        IF v_business_id IS NOT NULL THEN
            NEW.business_id := COALESCE(NEW.business_id, v_business_id);
        END IF;

        IF v_account_id IS NOT NULL THEN
            NEW.account_id := COALESCE(NEW.account_id, v_account_id);
        END IF;
    END IF;

    RETURN NEW;
END;
$function$

```

---

### Function / RPC: `garage_assign_bay`

- **Kind**: `f`
- **Arguments**: `p_bay_id uuid, p_work_order_id uuid, p_mechanic_name text`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.garage_assign_bay(p_bay_id uuid, p_work_order_id uuid, p_mechanic_name text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_bay record;
BEGIN
  SELECT * INTO v_bay FROM public.garage_bays WHERE id = p_bay_id AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND OR NOT public.can_access_branch(v_bay.branch_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'BAY_NOT_FOUND_OR_UNAUTHORIZED');
  END IF;

  UPDATE public.garage_bays
  SET status = 'Occupied',
      active_work_order_id = p_work_order_id,
      assigned_mechanic_name = p_mechanic_name,
      updated_at = now()
  WHERE id = v_bay.id;

  UPDATE public.garage_work_orders
  SET bay_id = v_bay.id,
      mechanic_name = p_mechanic_name,
      status = 'InProgress',
      updated_at = now()
  WHERE id = p_work_order_id AND branch_id = v_bay.branch_id AND deleted_at IS NULL;

  RETURN jsonb_build_object('success', true);
END;
$function$

```

---

### Function / RPC: `garage_release_bay`

- **Kind**: `f`
- **Arguments**: `p_bay_id uuid`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.garage_release_bay(p_bay_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_bay record;
BEGIN
  SELECT * INTO v_bay FROM public.garage_bays WHERE id = p_bay_id AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND OR NOT public.can_access_branch(v_bay.branch_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'BAY_NOT_FOUND_OR_UNAUTHORIZED');
  END IF;

  UPDATE public.garage_bays
  SET status = 'Free',
      active_work_order_id = NULL,
      assigned_mechanic_name = NULL,
      updated_at = now()
  WHERE id = v_bay.id;

  RETURN jsonb_build_object('success', true);
END;
$function$

```

---

### Function / RPC: `garage_requisition_part`

- **Kind**: `f`
- **Arguments**: `p_work_order_id uuid, p_part_id uuid, p_quantity numeric`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.garage_requisition_part(p_work_order_id uuid, p_part_id uuid, p_quantity numeric)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_wo record;
  v_part record;
  v_line_total numeric;
BEGIN
  SELECT * INTO v_wo FROM public.garage_work_orders WHERE id = p_work_order_id AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND OR NOT public.can_access_branch(v_wo.branch_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'WORK_ORDER_NOT_FOUND');
  END IF;

  SELECT * INTO v_part FROM public.garage_parts WHERE id = p_part_id AND branch_id = v_wo.branch_id AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'PART_NOT_FOUND');
  END IF;

  IF v_part.stock_quantity < p_quantity THEN
    RETURN jsonb_build_object('success', false, 'error', 'INSUFFICIENT_PART_STOCK');
  END IF;

  v_line_total := p_quantity * v_part.sell_price_dzd;

  UPDATE public.garage_parts
  SET stock_quantity = stock_quantity - p_quantity,
      updated_at = now()
  WHERE id = v_part.id;

  INSERT INTO public.garage_part_requisitions (
    account_id, business_id, branch_id, staff_id,
    work_order_id, part_id, part_name, quantity, unit_price_dzd, status
  ) VALUES (
    v_wo.account_id, v_wo.business_id, v_wo.branch_id, public.get_auth_staff_id(),
    v_wo.id, v_part.id, v_part.name, p_quantity, v_part.sell_price_dzd, 'Issued'
  );

  INSERT INTO public.garage_work_order_items (
    account_id, business_id, branch_id, staff_id,
    work_order_id, item_type, description, quantity, unit_price_dzd, total_dzd
  ) VALUES (
    v_wo.account_id, v_wo.business_id, v_wo.branch_id, public.get_auth_staff_id(),
    v_wo.id, 'part', v_part.name, p_quantity, v_part.sell_price_dzd, v_line_total
  );

  UPDATE public.garage_work_orders
  SET parts_total_dzd = parts_total_dzd + v_line_total,
      total_ttc_dzd = labor_total_dzd + parts_total_dzd + v_line_total,
      updated_at = now()
  WHERE id = v_wo.id;

  RETURN jsonb_build_object('success', true, 'newStock', v_part.stock_quantity - p_quantity);
END;
$function$

```

---

### Function / RPC: `generate_license_vouchers`

- **Kind**: `f`
- **Arguments**: `p_tier_rank integer, p_count integer, p_admin_secret text, p_notes text`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.generate_license_vouchers(p_tier_rank integer, p_count integer DEFAULT 1, p_admin_secret text DEFAULT NULL::text, p_notes text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_expected_secret text := NULLIF(current_setting('app.admin_secret', true), '');
  v_caller_role text := COALESCE(current_setting('request.jwt.claim.role', true), '');
  v_plan record;
  v_plan_code text;
  v_code text;
  v_codes text[] := '{}';
  i integer;
BEGIN
  IF v_caller_role <> 'service_role' AND (
    v_expected_secret IS NULL OR p_admin_secret IS DISTINCT FROM v_expected_secret
  ) THEN
    RETURN jsonb_build_object('success', false, 'error', 'UNAUTHORIZED_ADMIN_OPERATION');
  END IF;

  SELECT * INTO v_plan FROM public.subscription_plans WHERE tier_rank = p_tier_rank LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_TIER_RANK');
  END IF;

  v_plan_code := CASE p_tier_rank WHEN 1 THEN 'START' WHEN 2 THEN 'PRO' WHEN 3 THEN 'ENT' ELSE 'UNK' END;

  FOR i IN 1..GREATEST(1, LEAST(p_count, 500)) LOOP
    v_code := 'ATR-' || v_plan_code || '-LIFE-'
      || UPPER(SUBSTRING(encode(gen_random_bytes(2), 'hex'), 1, 4))
      || '-'
      || UPPER(SUBSTRING(encode(gen_random_bytes(2), 'hex'), 1, 4));
    WHILE EXISTS (SELECT 1 FROM public.license_vouchers WHERE UPPER(code) = UPPER(v_code)) LOOP
      v_code := 'ATR-' || v_plan_code || '-LIFE-'
        || UPPER(SUBSTRING(encode(gen_random_bytes(2), 'hex'), 1, 4))
        || '-'
        || UPPER(SUBSTRING(encode(gen_random_bytes(2), 'hex'), 1, 4));
    END LOOP;

    INSERT INTO public.license_vouchers (code, plan_id, duration_months, is_redeemed, created_by_note)
    VALUES (v_code, v_plan.id, -1, false, p_notes);
    v_codes := array_append(v_codes, v_code);
  END LOOP;

  RETURN jsonb_build_object(
    'success', true,
    'plan_name', v_plan.name,
    'tier_rank', p_tier_rank,
    'count', array_length(v_codes, 1),
    'codes', to_jsonb(v_codes)
  );
END;
$function$

```

---

### Function / RPC: `get_auth_account_id`

- **Kind**: `f`
- **Arguments**: `(none)`
- **Returns**: `uuid`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.get_auth_account_id()
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT COALESCE(
    (SELECT a.id FROM public.accounts a WHERE a.id = (SELECT auth.uid()) AND a.is_active = true LIMIT 1),
    (SELECT s.account_id FROM public.staff s WHERE s.auth_user_id = (SELECT auth.uid()) AND s.is_active = true AND s.deleted_at IS NULL LIMIT 1)
  );
$function$

```

---

### Function / RPC: `get_auth_staff_id`

- **Kind**: `f`
- **Arguments**: `(none)`
- **Returns**: `uuid`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.get_auth_staff_id()
 RETURNS uuid
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT s.id
  FROM public.staff s
  WHERE s.auth_user_id = (SELECT auth.uid())
    AND s.is_active = true
    AND s.deleted_at IS NULL
  ORDER BY s.created_at ASC
  LIMIT 1;
$function$

```

---

### Function / RPC: `get_staff_context`

- **Kind**: `f`
- **Arguments**: `p_account_id uuid, p_staff_id uuid`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.get_staff_context(p_account_id uuid, p_staff_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_staff       record;
    v_branches    jsonb;
    v_permissions jsonb;
BEGIN
    SELECT id, full_name, role, is_active INTO v_staff
    FROM public.staff
    WHERE id = p_staff_id AND account_id = p_account_id LIMIT 1;

    IF NOT FOUND OR NOT v_staff.is_active THEN
        RETURN jsonb_build_object('success', false, 'error', 'STAFF_NOT_FOUND_OR_INACTIVE');
    END IF;

    SELECT jsonb_agg(jsonb_build_object(
        'branch_id',   b.id,
        'branch_name', b.name,
        'is_main',     b.is_main_branch
    )) INTO v_branches
    FROM public.staff_branch_assignments sba
    JOIN public.branches b ON b.id = sba.branch_id
    WHERE sba.staff_id = p_staff_id AND b.is_active = true;

    SELECT jsonb_agg(jsonb_build_object(
        'branch_id',   smp.branch_id,
        'module_key',  m.key,
        'module_name', m.display_name,
        'can_view',    smp.can_view,
        'can_edit',    smp.can_edit,
        'can_delete',  smp.can_delete,
        'can_export',  smp.can_export
    )) INTO v_permissions
    FROM public.staff_module_permissions smp
    JOIN public.modules m ON m.id = smp.module_id
    WHERE smp.staff_id = p_staff_id;

    RETURN jsonb_build_object(
        'success',     true,
        'staff_id',    v_staff.id,
        'full_name',   v_staff.full_name,
        'role',        v_staff.role,
        'branches',    COALESCE(v_branches,    '[]'::jsonb),
        'permissions', COALESCE(v_permissions, '[]'::jsonb)
    );
END;
$function$

```

---

### Function / RPC: `get_staff_for_sync`

- **Kind**: `f`
- **Arguments**: `p_account_id uuid, p_facility_id uuid, p_updated_after timestamp with time zone`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.get_staff_for_sync(p_account_id uuid, p_facility_id uuid DEFAULT NULL::uuid, p_updated_after timestamp with time zone DEFAULT NULL::timestamp with time zone)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_result jsonb;
  v_auth_acc uuid := COALESCE(public.get_auth_account_id(), auth.uid());
  v_is_admin boolean := public.is_tenant_admin();
  v_uid uuid := auth.uid();
BEGIN
  IF v_auth_acc IS NULL OR v_auth_acc <> p_account_id THEN
    RETURN '[]'::jsonb;
  END IF;

  SELECT jsonb_agg(jsonb_build_object(
    'id',                  s.id,
    'account_id',          s.account_id,
    'tenant_id',           s.account_id,
    'business_id',         s.business_id,
    'branch_id',           COALESCE(s.branch_id, sba.branch_id),
    'primary_facility_id', COALESCE(
                             s.branch_id,
                             sba.branch_id,
                             (SELECT b.id FROM public.branches b
                              WHERE b.account_id = s.account_id AND b.is_main_branch = true LIMIT 1)
                           ),
    'full_name',           s.full_name,
    'email',               s.email,
    'phone',               s.phone,
    'role',                s.role,
    'salary',              CASE WHEN v_is_admin OR s.auth_user_id = v_uid THEN s.salary ELSE 0 END,
    'payment_day',         CASE WHEN v_is_admin OR s.auth_user_id = v_uid THEN s.payment_day ELSE 1 END,
    'ccp_number',          CASE WHEN v_is_admin OR s.auth_user_id = v_uid THEN s.ccp_number ELSE NULL END,
    'ccp_key',             CASE WHEN v_is_admin OR s.auth_user_id = v_uid THEN s.ccp_key ELSE NULL END,
    'bank_rib',            CASE WHEN v_is_admin OR s.auth_user_id = v_uid THEN s.bank_rib ELSE NULL END,
    'payment_method',      s.payment_method,
    'card_id',                 s.card_id,
    'badge_token',             s.badge_token,
    'chair_or_studio',         s.chair_or_studio,
    'service_commission_rate', s.service_commission_rate,
    'retail_commission_rate',  s.retail_commission_rate,
    'status',                  s.status,
    'is_owner',            (s.role IN ('owner', 'agency_director')),
    'is_active',           s.is_active,
    'auth_user_id',        s.auth_user_id,
    'created_at',          s.created_at,
    'updated_at',          s.updated_at
  ))
  INTO v_result
  FROM public.staff s
  LEFT JOIN public.staff_branch_assignments sba
    ON sba.staff_id = s.id AND sba.deleted_at IS NULL
  WHERE s.account_id = p_account_id
    AND s.deleted_at IS NULL
    AND s.is_active = true
    AND (p_updated_after IS NULL OR s.updated_at > p_updated_after)
    AND (p_facility_id IS NULL OR s.branch_id = p_facility_id OR sba.branch_id = p_facility_id OR (s.branch_id IS NULL AND sba.branch_id IS NULL));

  RETURN COALESCE(v_result, '[]'::jsonb);
END;
$function$

```

---

### Function / RPC: `get_staff_profiles`

- **Kind**: `f`
- **Arguments**: `p_email text`
- **Returns**: `TABLE(id uuid, full_name text, email text, role text, role_rank integer, has_pin boolean, account_id uuid, branch_id uuid)`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.get_staff_profiles(p_email text)
 RETURNS TABLE(id uuid, full_name text, email text, role text, role_rank integer, has_pin boolean, account_id uuid, branch_id uuid)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT
    s.id,
    s.full_name,
    s.email,
    s.role::text,
    CASE s.role
      WHEN 'owner' THEN 8
      WHEN 'agency_director' THEN 8
      WHEN 'manager' THEN 1
      WHEN 'cashier' THEN 2
      WHEN 'technician' THEN 3
      WHEN 'stylist' THEN 7
      WHEN 'waiter' THEN 4
      ELSE 7
    END AS role_rank,
    (s.pin_hash IS NOT NULL) AS has_pin,
    s.account_id,
    s.branch_id
  FROM public.staff s
  WHERE s.account_id = public.get_auth_account_id()
    AND lower(trim(s.email)) = lower(trim(p_email))
    AND s.is_active = true
    AND s.deleted_at IS NULL;
$function$

```

---

### Function / RPC: `get_tenant_facilities`

- **Kind**: `f`
- **Arguments**: `p_tenant_id uuid`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.get_tenant_facilities(p_tenant_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_result jsonb;
  v_auth_acc uuid := COALESCE(public.get_auth_account_id(), auth.uid());
BEGIN
  IF v_auth_acc IS NULL OR v_auth_acc <> p_tenant_id THEN
    RETURN '[]'::jsonb;
  END IF;

  SELECT jsonb_agg(jsonb_build_object(
    'id',          br.id,
    'tenant_id',   br.account_id,
    'business_id', br.business_id,
    'name',        br.name,
    'description', COALESCE(b.name, br.name),
    'slug',        LOWER(REPLACE(br.name, ' ', '-')),
    'address',     COALESCE(br.address, b.address),
    'phone',       COALESCE(br.phone, b.phone),
    'category',    b.category,
    'type',        CASE b.category
                     WHEN 'membership_session'       THEN 1
                     WHEN 'appointment_service'      THEN 5
                     WHEN 'pos_inventory'            THEN 6
                     WHEN 'project_milestone'        THEN 13
                     WHEN 'rental_booking'           THEN 14
                     WHEN 'education_cohort'         THEN 15
                     WHEN 'freelance_solo'           THEN 16
                     WHEN 'trading_commercial'       THEN 17
                     WHEN 'medical_clinic'           THEN 18
                     WHEN 'auto_garage'              THEN 19
                     WHEN 'real_estate'              THEN 20
                     WHEN 'manufacturing_production' THEN 21
                     WHEN 'legal_accounting'         THEN 22
                     WHEN 'logistics_delivery'       THEN 23
                     WHEN 'construction_contractor'  THEN 24
                     WHEN 'agriculture_farming'      THEN 25
                     ELSE 12
                   END,
    'is_active',   br.is_active,
    'created_at',  br.created_at
  ))
  INTO v_result
  FROM public.branches br
  LEFT JOIN public.businesses b ON b.id = br.business_id
  WHERE br.account_id = p_tenant_id
    AND br.is_active = true
    AND br.deleted_at IS NULL;

  RETURN COALESCE(v_result, '[]'::jsonb);
END;
$function$

```

---

### Function / RPC: `gym_record_check_in`

- **Kind**: `f`
- **Arguments**: `p_branch_id uuid, p_member_id uuid, p_method text, p_device_id text`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.gym_record_check_in(p_branch_id uuid, p_member_id uuid, p_method text DEFAULT 'rfid'::text, p_device_id text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_member record;
  v_status text := 'granted';
  v_new_sessions int;
  v_checkin_id uuid;
BEGIN
  IF NOT public.can_access_branch(p_branch_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'BRANCH_ACCESS_DENIED');
  END IF;

  SELECT * INTO v_member
  FROM public.gym_members
  WHERE id = p_member_id AND branch_id = p_branch_id AND deleted_at IS NULL
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'MEMBER_NOT_FOUND');
  END IF;

  IF v_member.status IN ('Banned', 'Suspended', 'Frozen') THEN
    v_status := 'denied_frozen';
  ELSIF v_member.status = 'Expired' OR (v_member.expiration_date IS NOT NULL AND v_member.expiration_date < CURRENT_DATE) THEN
    v_status := 'denied_expired';
  ELSIF v_member.remaining_sessions IS NOT NULL AND v_member.remaining_sessions <= 0 THEN
    v_status := 'denied_quota';
  END IF;

  v_new_sessions := v_member.remaining_sessions;
  IF v_status = 'granted' AND v_member.remaining_sessions IS NOT NULL THEN
    v_new_sessions := GREATEST(0, v_member.remaining_sessions - 1);
    UPDATE public.gym_members
    SET remaining_sessions = v_new_sessions,
        updated_at = now()
    WHERE id = v_member.id;
  END IF;

  INSERT INTO public.gym_check_ins (
    account_id, business_id, branch_id, staff_id, device_id,
    member_id, member_name, method, status, remaining_sessions_after
  ) VALUES (
    v_member.account_id, v_member.business_id, v_member.branch_id, public.get_auth_staff_id(), p_device_id,
    v_member.id, v_member.full_name, COALESCE(p_method, 'rfid'), v_status, v_new_sessions
  ) RETURNING id INTO v_checkin_id;

  RETURN jsonb_build_object(
    'success', (v_status = 'granted'),
    'status', v_status,
    'checkInId', v_checkin_id,
    'remainingSessions', v_new_sessions
  );
END;
$function$

```

---

### Function / RPC: `is_tenant_admin`

- **Kind**: `f`
- **Arguments**: `(none)`
- **Returns**: `boolean`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.is_tenant_admin()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT
    public.is_tenant_owner()
    OR EXISTS (
      SELECT 1 FROM public.staff s
      WHERE s.auth_user_id = (SELECT auth.uid())
        AND s.is_active = true
        AND s.deleted_at IS NULL
        AND s.role = 'manager'
    );
$function$

```

---

### Function / RPC: `is_tenant_owner`

- **Kind**: `f`
- **Arguments**: `(none)`
- **Returns**: `boolean`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.is_tenant_owner()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
  SELECT
    EXISTS (
      SELECT 1 FROM public.accounts a
      WHERE a.id = (SELECT auth.uid())
        AND a.is_active = true
    )
    OR EXISTS (
      SELECT 1 FROM public.staff s
      WHERE s.auth_user_id = (SELECT auth.uid())
        AND s.is_active = true
        AND s.deleted_at IS NULL
        AND s.role IN ('owner', 'agency_director')
    );
$function$

```

---

### Function / RPC: `legal_escrow_movement`

- **Kind**: `f`
- **Arguments**: `p_client_id uuid, p_matter_id uuid, p_movement_type text, p_amount_dzd numeric, p_reference text, p_notes text`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.legal_escrow_movement(p_client_id uuid, p_matter_id uuid, p_movement_type text, p_amount_dzd numeric, p_reference text, p_notes text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_client record;
  v_new_bal numeric;
  v_mov_id uuid;
BEGIN
  SELECT * INTO v_client FROM public.legal_clients WHERE id = p_client_id AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND OR NOT public.can_access_branch(v_client.branch_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'CLIENT_NOT_FOUND_OR_UNAUTHORIZED');
  END IF;

  IF p_movement_type IN ('withdrawal', 'fee_transfer') AND v_client.escrow_balance_dzd < p_amount_dzd THEN
    RETURN jsonb_build_object('success', false, 'error', 'INSUFFICIENT_ESCROW_BALANCE');
  END IF;

  v_new_bal := CASE
    WHEN p_movement_type = 'deposit' THEN v_client.escrow_balance_dzd + p_amount_dzd
    ELSE v_client.escrow_balance_dzd - p_amount_dzd
  END;

  UPDATE public.legal_clients SET escrow_balance_dzd = v_new_bal, updated_at = now() WHERE id = v_client.id;

  INSERT INTO public.legal_escrow_movements (
    account_id, business_id, branch_id, staff_id,
    client_id, matter_id, movement_type, amount_dzd, reference, notes
  ) VALUES (
    v_client.account_id, v_client.business_id, v_client.branch_id, public.get_auth_staff_id(),
    v_client.id, p_matter_id, p_movement_type, p_amount_dzd, p_reference, p_notes
  ) RETURNING id INTO v_mov_id;

  RETURN jsonb_build_object('success', true, 'movementId', v_mov_id, 'newBalanceDzd', v_new_bal);
END;
$function$

```

---

### Function / RPC: `logistics_seal_bag`

- **Kind**: `f`
- **Arguments**: `p_bag_id uuid, p_seal_number text, p_parcel_ids uuid[]`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.logistics_seal_bag(p_bag_id uuid, p_seal_number text, p_parcel_ids uuid[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_bag record;
  v_count int;
BEGIN
  SELECT * INTO v_bag FROM public.logistics_courier_bags WHERE id = p_bag_id AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND OR NOT public.can_access_branch(v_bag.branch_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'BAG_NOT_FOUND_OR_UNAUTHORIZED');
  END IF;

  UPDATE public.logistics_parcels
  SET bag_id = v_bag.id,
      status = 'InTransit',
      updated_at = now()
  WHERE id = ANY(p_parcel_ids)
    AND branch_id = v_bag.branch_id
    AND deleted_at IS NULL;

  GET DIAGNOSTICS v_count = ROW_COUNT;

  UPDATE public.logistics_courier_bags
  SET seal_number = p_seal_number,
      parcel_count = v_count,
      status = 'Sealed',
      sealed_at = now(),
      updated_at = now()
  WHERE id = v_bag.id;

  RETURN jsonb_build_object('success', true, 'parcelCount', v_count);
END;
$function$

```

---

### Function / RPC: `mfg_process_material_voucher`

- **Kind**: `f`
- **Arguments**: `p_branch_id uuid, p_voucher_number text, p_order_id uuid, p_material_id uuid, p_voucher_type text, p_quantity numeric, p_operator_name text, p_notes text`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.mfg_process_material_voucher(p_branch_id uuid, p_voucher_number text, p_order_id uuid, p_material_id uuid, p_voucher_type text, p_quantity numeric, p_operator_name text DEFAULT NULL::text, p_notes text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_mat record;
  v_new_qty numeric;
  v_voucher_id uuid;
BEGIN
  IF NOT public.can_access_branch(p_branch_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'BRANCH_ACCESS_DENIED');
  END IF;

  SELECT * INTO v_mat FROM public.mfg_raw_materials
  WHERE id = p_material_id AND branch_id = p_branch_id AND deleted_at IS NULL FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'MATERIAL_NOT_FOUND');
  END IF;

  v_new_qty := CASE
    WHEN p_voucher_type = 'consumption' THEN GREATEST(0, v_mat.stock_quantity - p_quantity)
    ELSE v_mat.stock_quantity + p_quantity
  END;

  UPDATE public.mfg_raw_materials
  SET stock_quantity = v_new_qty, updated_at = now()
  WHERE id = v_mat.id;

  INSERT INTO public.mfg_material_vouchers (
    account_id, business_id, branch_id, staff_id,
    voucher_number, order_id, material_id, material_name,
    voucher_type, quantity, operator_name, notes
  ) VALUES (
    v_mat.account_id, v_mat.business_id, p_branch_id, public.get_auth_staff_id(),
    p_voucher_number, p_order_id, v_mat.id, v_mat.name,
    p_voucher_type, p_quantity, p_operator_name, p_notes
  ) RETURNING id INTO v_voucher_id;

  RETURN jsonb_build_object('success', true, 'voucherId', v_voucher_id, 'newStock', v_new_qty);
END;
$function$

```

---

### Function / RPC: `onboard_owner_account`

- **Kind**: `f`
- **Arguments**: `p_owner_id uuid, p_full_name text, p_email text, p_business_name text, p_branch_name text, p_category text, p_hardware_id text, p_device_label text, p_address text, p_phone text, p_voucher_code text, p_modules text[]`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.onboard_owner_account(p_owner_id uuid, p_full_name text, p_email text, p_business_name text, p_branch_name text, p_category text DEFAULT 'pos_inventory'::text, p_hardware_id text DEFAULT NULL::text, p_device_label text DEFAULT 'Main PC'::text, p_address text DEFAULT NULL::text, p_phone text DEFAULT NULL::text, p_voucher_code text DEFAULT NULL::text, p_modules text[] DEFAULT NULL::text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_now          timestamptz := now();
    v_business_id  uuid;
    v_branch_id    uuid;
    v_free_plan_id uuid;
    v_voucher      record;
    v_plan_id      uuid;
    v_plan_name    text;
    v_tier_rank    integer;
    v_is_lifetime  boolean := false;
    v_trial_ends   timestamptz := NULL;
    v_sub_status   text := 'trialing';
    v_module       record;
    v_mod_key      text;
BEGIN
    SELECT id, name, tier_rank INTO v_free_plan_id, v_plan_name, v_tier_rank
    FROM public.subscription_plans
    WHERE is_free_tier = true
    LIMIT 1;

    IF v_free_plan_id IS NULL THEN
        RAISE EXCEPTION 'DATABASE_CORRUPT: subscription_plans has no free tier seeded.';
    END IF;

    v_plan_id    := v_free_plan_id;
    v_trial_ends := v_now + interval '14 days';

    IF p_voucher_code IS NOT NULL AND trim(p_voucher_code) != '' THEN
        SELECT lv.*, sp.name AS plan_name, sp.tier_rank AS plan_rank
        INTO v_voucher
        FROM public.license_vouchers lv
        JOIN public.subscription_plans sp ON sp.id = lv.plan_id
        WHERE lv.code = trim(p_voucher_code)
          AND lv.is_redeemed = false
        LIMIT 1;

        IF FOUND THEN
            v_plan_id     := v_voucher.plan_id;
            v_plan_name   := v_voucher.plan_name;
            v_tier_rank   := v_voucher.plan_rank;
            v_is_lifetime := (v_voucher.duration_months = -1);
            v_trial_ends  := NULL;
            v_sub_status  := 'active';

            UPDATE public.license_vouchers
            SET is_redeemed = true,
                redeemed_by = p_owner_id,
                redeemed_at = v_now
            WHERE id = v_voucher.id;
        END IF;
    END IF;

    IF NOT EXISTS (SELECT 1 FROM public.accounts WHERE id = p_owner_id) THEN
        INSERT INTO public.accounts (id, full_name, email, phone_number, is_active, created_at, updated_at)
        VALUES (p_owner_id, p_full_name, p_email, p_phone, true, v_now, v_now);
    END IF;

    INSERT INTO public.businesses (account_id, category, name, address, phone, is_active, created_at, updated_at)
    VALUES (p_owner_id, p_category, p_business_name, p_address, p_phone, true, v_now, v_now)
    RETURNING id INTO v_business_id;

    INSERT INTO public.branches (account_id, business_id, name, address, phone, is_active, is_main_branch, created_at, updated_at)
    VALUES (p_owner_id, v_business_id, p_branch_name, p_address, p_phone, true, true, v_now, v_now)
    RETURNING id INTO v_branch_id;

    IF p_hardware_id IS NOT NULL AND trim(p_hardware_id) != '' THEN
        INSERT INTO public.devices (account_id, branch_id, hardware_id, label, is_active, last_seen_at, registered_at)
        VALUES (p_owner_id, v_branch_id, trim(p_hardware_id), coalesce(p_device_label, 'Main PC'), true, v_now, v_now)
        ON CONFLICT (hardware_id) DO UPDATE
            SET branch_id    = EXCLUDED.branch_id,
                is_active    = true,
                last_seen_at = v_now;
    END IF;

    INSERT INTO public.account_subscriptions (
        account_id, plan_id, status, is_lifetime,
        trial_ends_at, current_period_end, grace_ends_at, activated_by_voucher, created_at, updated_at
    )
    VALUES (
        p_owner_id, v_plan_id, v_sub_status, v_is_lifetime,
        v_trial_ends, NULL, NULL,
        CASE WHEN v_voucher.id IS NOT NULL THEN v_voucher.id ELSE NULL END,
        v_now, v_now
    )
    ON CONFLICT (account_id) DO UPDATE
        SET plan_id              = EXCLUDED.plan_id,
            status               = EXCLUDED.status,
            is_lifetime          = EXCLUDED.is_lifetime,
            trial_ends_at        = EXCLUDED.trial_ends_at,
            activated_by_voucher = coalesce(EXCLUDED.activated_by_voucher, account_subscriptions.activated_by_voucher),
            updated_at           = v_now;

    IF NOT EXISTS (SELECT 1 FROM public.staff WHERE auth_user_id = p_owner_id) THEN
        INSERT INTO public.staff (account_id, auth_user_id, full_name, email, role, is_active, created_at, updated_at)
        VALUES (p_owner_id, p_owner_id, p_full_name, p_email, 'owner', true, v_now, v_now);
    END IF;

    FOR v_module IN SELECT id FROM public.modules WHERE is_core = true LOOP
        INSERT INTO public.branch_modules (branch_id, module_id, is_enabled, enabled_at)
        VALUES (v_branch_id, v_module.id, true, v_now)
        ON CONFLICT (branch_id, module_id) DO NOTHING;
    END LOOP;

    RETURN jsonb_build_object(
        'success',       true,
        'account_id',    p_owner_id,
        'business_id',   v_business_id,
        'branch_id',     v_branch_id,
        'plan_status',   v_sub_status,
        'is_lifetime',   v_is_lifetime,
        'plan_name',     v_plan_name,
        'tier_rank',     v_tier_rank,
        'trial_ends_at', v_trial_ends
    );
END;
$function$

```

---

### Function / RPC: `onboard_owner_account`

- **Kind**: `f`
- **Arguments**: `p_owner_id uuid, p_full_name text, p_email text, p_business_name text, p_branch_name text, p_category text, p_device_label text, p_voucher_code text, p_modules jsonb`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.onboard_owner_account(p_owner_id uuid, p_full_name text, p_email text, p_business_name text, p_branch_name text, p_category text DEFAULT 'membership_session'::text, p_device_label text DEFAULT 'Web Terminal'::text, p_voucher_code text DEFAULT NULL::text, p_modules jsonb DEFAULT NULL::jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_account_id uuid;
  v_business_id uuid;
  v_branch_id uuid;
  v_plan_id uuid;
  v_plan_name text := 'Free Trial';
  v_tier_rank int := 0;
  v_is_lifetime boolean := false;
  v_status text := 'trial';
  v_voucher_res jsonb;
BEGIN
  v_account_id := COALESCE(auth.uid(), p_owner_id, gen_random_uuid());

  SELECT id, name, tier_rank INTO v_plan_id, v_plan_name, v_tier_rank
  FROM public.subscription_plans WHERE is_free_tier = true LIMIT 1;

  IF v_plan_id IS NULL THEN
    INSERT INTO public.subscription_plans (name, tier_rank, max_businesses, max_branches, max_devices, max_staff, is_free_tier, trial_days)
    VALUES ('Free Trial', 0, 1, 1, 1, 3, true, 30)
    RETURNING id, name, tier_rank INTO v_plan_id, v_plan_name, v_tier_rank;
  END IF;

  INSERT INTO public.accounts (id, full_name, email, is_active)
  VALUES (v_account_id, p_full_name, p_email, true)
  ON CONFLICT (id) DO UPDATE
    SET full_name = EXCLUDED.full_name,
        email = EXCLUDED.email,
        updated_at = now();

  INSERT INTO public.account_subscriptions (account_id, plan_id, status, is_lifetime, trial_ends_at)
  VALUES (v_account_id, v_plan_id, 'trial', false, now() + interval '30 days')
  ON CONFLICT (account_id) DO NOTHING;

  INSERT INTO public.businesses (account_id, name, display_name, category)
  VALUES (v_account_id, p_business_name, p_business_name, p_category)
  RETURNING id INTO v_business_id;

  INSERT INTO public.branches (account_id, business_id, name, code, is_main_branch)
  VALUES (v_account_id, v_business_id, p_branch_name, 'MAIN-01', true)
  RETURNING id INTO v_branch_id;

  INSERT INTO public.staff (account_id, business_id, branch_id, auth_user_id, full_name, email, role, is_active)
  VALUES (v_account_id, v_business_id, v_branch_id, auth.uid(), p_full_name, p_email, 'owner', true);

  IF p_voucher_code IS NOT NULL AND trim(p_voucher_code) <> '' THEN
    v_voucher_res := public.redeem_license_voucher(v_account_id, p_voucher_code);
    IF COALESCE((v_voucher_res->>'success')::boolean, false) THEN
      v_status := 'active';
      v_is_lifetime := COALESCE((v_voucher_res->'plan'->>'is_lifetime')::boolean, true);
      v_tier_rank := COALESCE((v_voucher_res->'plan'->>'tier_rank')::int, v_tier_rank);
      v_plan_name := COALESCE(v_voucher_res->'plan'->>'name', v_plan_name);
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'account_id', v_account_id,
    'business_id', v_business_id,
    'branch_id', v_branch_id,
    'plan_status', v_status,
    'is_lifetime', v_is_lifetime,
    'tier_rank', v_tier_rank,
    'plan_name', v_plan_name
  );
END;
$function$

```

---

### Function / RPC: `pm_approve_disbursement`

- **Kind**: `f`
- **Arguments**: `p_type text, p_id uuid, p_approver_id text, p_notes text`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.pm_approve_disbursement(p_type text, p_id uuid, p_approver_id text, p_notes text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
AS $function$
BEGIN
  IF p_type = 'expense' THEN
    UPDATE public.pm_expenses
    SET status = 'approved_by_direction',
        direction_approved_at = now(),
        direction_notes = p_notes
    WHERE id = p_id;
    RETURN jsonb_build_object('success', true, 'type', 'expense', 'id', p_id);

  ELSIF p_type = 'payroll_batch' THEN
    UPDATE public.pm_payroll_batches
    SET status = 'approved_by_direction',
        direction_approved_at = now()
    WHERE id = p_id;
    RETURN jsonb_build_object('success', true, 'type', 'payroll_batch', 'id', p_id);

  ELSE
    RETURN jsonb_build_object('success', false, 'error', 'Invalid disbursement type');
  END IF;
END;
$function$

```

---

### Function / RPC: `pm_approve_disbursement`

- **Kind**: `f`
- **Arguments**: `p_type text, p_id uuid, p_approver_id uuid, p_notes text`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.pm_approve_disbursement(p_type text, p_id uuid, p_approver_id uuid DEFAULT NULL::uuid, p_notes text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_exp record;
  v_batch record;
BEGIN
  IF p_type = 'expense' THEN
    SELECT * INTO v_exp FROM public.pm_expenses WHERE id = p_id AND deleted_at IS NULL FOR UPDATE;
    IF NOT FOUND OR NOT public.can_access_branch(v_exp.branch_id) THEN
      RETURN jsonb_build_object('success', false, 'error', 'EXPENSE_NOT_FOUND_OR_UNAUTHORIZED');
    END IF;
    UPDATE public.pm_expenses
    SET status = 'approved_by_direction',
        direction_approved_at = now(),
        direction_notes = p_notes,
        updated_by_staff_id = COALESCE(public.get_auth_staff_id(), p_approver_id),
        updated_at = now()
    WHERE id = p_id;
    RETURN jsonb_build_object('success', true, 'type', 'expense', 'id', p_id);

  ELSIF p_type = 'payroll_batch' THEN
    SELECT * INTO v_batch FROM public.pm_payroll_batches WHERE id = p_id AND deleted_at IS NULL FOR UPDATE;
    IF NOT FOUND OR NOT public.can_access_branch(v_batch.branch_id) THEN
      RETURN jsonb_build_object('success', false, 'error', 'BATCH_NOT_FOUND_OR_UNAUTHORIZED');
    END IF;
    UPDATE public.pm_payroll_batches
    SET status = 'approved_by_direction',
        direction_approved_at = now(),
        updated_by_staff_id = COALESCE(public.get_auth_staff_id(), p_approver_id),
        updated_at = now()
    WHERE id = p_id;
    RETURN jsonb_build_object('success', true, 'type', 'payroll_batch', 'id', p_id);
  ELSE
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_DISBURSEMENT_TYPE');
  END IF;
END;
$function$

```

---

### Function / RPC: `pm_check_budget_burn`

- **Kind**: `f`
- **Arguments**: `p_project_id uuid`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.pm_check_budget_burn(p_project_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_project record;
  v_total_expenses numeric := 0;
  v_total_payroll numeric := 0;
  v_total_spent numeric := 0;
  v_burn_rate numeric := 0;
BEGIN
  SELECT * INTO v_project FROM public.pm_projects WHERE id = p_project_id AND deleted_at IS NULL;
  IF NOT FOUND OR NOT public.can_access_branch(v_project.branch_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'PROJECT_NOT_FOUND_OR_UNAUTHORIZED');
  END IF;

  SELECT COALESCE(SUM(amount_dzd), 0) INTO v_total_expenses
  FROM public.pm_expenses
  WHERE project_id = p_project_id AND deleted_at IS NULL AND status <> 'rejected';

  SELECT COALESCE(SUM(total_amount_dzd), 0) INTO v_total_payroll
  FROM public.pm_payroll_batches
  WHERE project_id = p_project_id AND deleted_at IS NULL;

  v_total_spent := v_total_expenses + v_total_payroll;
  IF v_project.budget_cap_dzd > 0 THEN
    v_burn_rate := ROUND((v_total_spent / v_project.budget_cap_dzd) * 100, 2);
  END IF;

  RETURN jsonb_build_object(
    'projectId', p_project_id,
    'budgetCapDzd', v_project.budget_cap_dzd,
    'totalSpentDzd', v_total_spent,
    'burnRatePercent', v_burn_rate,
    'isWarningThreshold', (v_burn_rate >= 85),
    'isBudgetExceeded', (v_burn_rate >= 100)
  );
END;
$function$

```

---

### Function / RPC: `pm_close_roll_call`

- **Kind**: `f`
- **Arguments**: `p_mission_id uuid, p_supervisor_id text, p_attendances jsonb`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.pm_close_roll_call(p_mission_id uuid, p_supervisor_id text, p_attendances jsonb)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_item jsonb;
  v_batch_id uuid;
  v_mission record;
  v_total_amount numeric := 0;
  v_count int := 0;
BEGIN
  SELECT * INTO v_mission
  FROM public.pm_missions
  WHERE id = p_mission_id AND deleted_at IS NULL
  FOR UPDATE;

  IF NOT FOUND OR NOT public.can_access_branch(v_mission.branch_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'MISSION_NOT_FOUND_OR_UNAUTHORIZED');
  END IF;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_attendances) LOOP
    UPDATE public.pm_attendances
    SET status = (v_item->>'status'),
        minutes_late = COALESCE((v_item->>'minutesLate')::int, 0),
        shift_rating = COALESCE((v_item->>'shiftRating')::int, 5),
        gross_payable_dzd = CASE
          WHEN (v_item->>'status') IN ('present', 'late', 'replacement')
          THEN COALESCE((v_item->>'dayRateDzd')::numeric, 3500)
          ELSE 0
        END,
        is_locked = true,
        locked_at = now(),
        updated_at = now()
    WHERE id = (v_item->>'id')::uuid
      AND branch_id = v_mission.branch_id
      AND deleted_at IS NULL;

    IF (v_item->>'status') IN ('present', 'late', 'replacement') THEN
      v_total_amount := v_total_amount + COALESCE((v_item->>'dayRateDzd')::numeric, 3500);
      v_count := v_count + 1;
    END IF;
  END LOOP;

  INSERT INTO public.pm_payroll_batches (
    account_id, business_id, branch_id, staff_id,
    project_id, project_title, mission_id, mission_code,
    batch_number, total_beneficiaries, total_amount_dzd, status
  ) VALUES (
    v_mission.account_id, v_mission.business_id, v_mission.branch_id, public.get_auth_staff_id(),
    v_mission.project_id, v_mission.project_title, v_mission.id, v_mission.code,
    'PAY-' || to_char(now(), 'YYYYMMDD-HH24MI'), v_count, v_total_amount, 'pending_direction_approval'
  ) RETURNING id INTO v_batch_id;

  RETURN jsonb_build_object(
    'success', true,
    'batchId', v_batch_id,
    'totalBeneficiaries', v_count,
    'totalAmountDzd', v_total_amount
  );
END;
$function$

```

---

### Function / RPC: `pos_process_sale`

- **Kind**: `f`
- **Arguments**: `p_branch_id uuid, p_receipt_number text, p_payment_method text, p_items jsonb, p_customer_id uuid, p_customer_name text, p_discount_amount numeric, p_notes text, p_device_id text`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.pos_process_sale(p_branch_id uuid, p_receipt_number text, p_payment_method text, p_items jsonb, p_customer_id uuid DEFAULT NULL::uuid, p_customer_name text DEFAULT NULL::text, p_discount_amount numeric DEFAULT 0, p_notes text DEFAULT NULL::text, p_device_id text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_branch record;
  v_sale_id uuid;
  v_item jsonb;
  v_prod record;
  v_qty numeric;
  v_price numeric;
  v_line_total numeric;
  v_subtotal numeric := 0;
  v_total numeric := 0;
BEGIN
  IF NOT public.can_access_branch(p_branch_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'BRANCH_ACCESS_DENIED');
  END IF;

  SELECT * INTO v_branch FROM public.branches WHERE id = p_branch_id LIMIT 1;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_qty := COALESCE((v_item->>'quantity')::numeric, 1);
    v_price := COALESCE((v_item->>'unitPrice')::numeric, 0);
    v_subtotal := v_subtotal + (v_qty * v_price);
  END LOOP;

  v_total := GREATEST(0, v_subtotal - COALESCE(p_discount_amount, 0));

  INSERT INTO public.pos_sales (
    account_id, business_id, branch_id, staff_id, device_id,
    customer_id, customer_name, receipt_number,
    subtotal_amount, discount_amount, tax_amount, total_amount,
    payment_method, status, notes
  ) VALUES (
    v_branch.account_id, v_branch.business_id, p_branch_id, public.get_auth_staff_id(), p_device_id,
    p_customer_id, p_customer_name, p_receipt_number,
    v_subtotal, COALESCE(p_discount_amount, 0), 0, v_total,
    COALESCE(p_payment_method, 'Cash'), 'Completed', p_notes
  ) RETURNING id INTO v_sale_id;

  FOR v_item IN SELECT * FROM jsonb_array_elements(p_items) LOOP
    v_qty := COALESCE((v_item->>'quantity')::numeric, 1);
    v_price := COALESCE((v_item->>'unitPrice')::numeric, 0);
    v_line_total := v_qty * v_price;

    INSERT INTO public.pos_sale_items (
      account_id, business_id, branch_id, staff_id, device_id,
      sale_id, product_id, product_name, quantity, unit_price, total_price
    ) VALUES (
      v_branch.account_id, v_branch.business_id, p_branch_id, public.get_auth_staff_id(), p_device_id,
      v_sale_id, NULLIF(v_item->>'productId', '')::uuid,
      COALESCE(v_item->>'productName', 'Item'), v_qty, v_price, v_line_total
    );

    IF NULLIF(v_item->>'productId', '') IS NOT NULL THEN
      SELECT * INTO v_prod FROM public.pos_products
      WHERE id = (v_item->>'productId')::uuid AND branch_id = p_branch_id AND deleted_at IS NULL
      FOR UPDATE;

      IF FOUND THEN
        UPDATE public.pos_products
        SET stock_quantity = GREATEST(0, stock_quantity - v_qty),
            updated_at = now()
        WHERE id = v_prod.id;

        INSERT INTO public.pos_stock_movements (
          account_id, business_id, branch_id, staff_id, device_id,
          product_id, product_name, movement_type, quantity,
          previous_stock, new_stock, reason, reference_id
        ) VALUES (
          v_branch.account_id, v_branch.business_id, p_branch_id, public.get_auth_staff_id(), p_device_id,
          v_prod.id, v_prod.name, 'sale', v_qty,
          v_prod.stock_quantity, GREATEST(0, v_prod.stock_quantity - v_qty),
          'POS Receipt ' || p_receipt_number, v_sale_id
        );
      END IF;
    END IF;
  END LOOP;

  RETURN jsonb_build_object('success', true, 'saleId', v_sale_id, 'totalAmount', v_total);
END;
$function$

```

---

### Function / RPC: `redeem_license_voucher`

- **Kind**: `f`
- **Arguments**: `p_account_id uuid, p_voucher_code text`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.redeem_license_voucher(p_account_id uuid, p_voucher_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_voucher record;
  v_plan record;
  v_auth_acc uuid := COALESCE(public.get_auth_account_id(), auth.uid());
  v_is_lifetime boolean;
BEGIN
  IF v_auth_acc IS NULL OR v_auth_acc <> p_account_id THEN
    RETURN jsonb_build_object('success', false, 'message', 'Unauthorized account operation');
  END IF;

  SELECT * INTO v_voucher
  FROM public.license_vouchers
  WHERE upper(trim(code)) = upper(trim(p_voucher_code))
    AND is_redeemed = false
  FOR UPDATE;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'message', 'Invalid or already redeemed voucher code');
  END IF;

  SELECT * INTO v_plan FROM public.subscription_plans WHERE id = v_voucher.plan_id LIMIT 1;
  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'message', 'Plan configuration missing for voucher');
  END IF;

  v_is_lifetime := (COALESCE(v_voucher.duration_months, 0) <= 0);

  UPDATE public.license_vouchers
  SET is_redeemed = true,
      redeemed_by_account_id = p_account_id,
      redeemed_at = now()
  WHERE id = v_voucher.id;

  INSERT INTO public.account_subscriptions (
    account_id, plan_id, status, is_lifetime, activated_by_voucher, created_at, updated_at
  ) VALUES (
    p_account_id, v_voucher.plan_id, 'active', v_is_lifetime, v_voucher.id, now(), now()
  )
  ON CONFLICT (account_id) DO UPDATE
    SET plan_id = EXCLUDED.plan_id,
        status = 'active',
        is_lifetime = EXCLUDED.is_lifetime,
        activated_by_voucher = EXCLUDED.activated_by_voucher,
        updated_at = now();

  RETURN jsonb_build_object(
    'success', true,
    'plan', jsonb_build_object('name', v_plan.name, 'tier_rank', v_plan.tier_rank, 'is_lifetime', v_is_lifetime),
    'message', 'License activated successfully!'
  );
END;
$function$

```

---

### Function / RPC: `redeem_salon_package_or_gift_card`

- **Kind**: `f`
- **Arguments**: `p_package_id uuid, p_gift_card_id uuid, p_amount_centimes bigint`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.redeem_salon_package_or_gift_card(
  p_package_id uuid DEFAULT NULL::uuid,
  p_gift_card_id uuid DEFAULT NULL::uuid,
  p_amount_centimes bigint DEFAULT 0
)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_pkg record;
  v_gc record;
  v_next_sessions integer;
  v_next_remaining bigint;
  v_deducted bigint := 0;
BEGIN
  IF p_package_id IS NOT NULL THEN
    SELECT * INTO v_pkg
    FROM public.salon_prepaid_packages
    WHERE id = p_package_id AND deleted_at IS NULL
    FOR UPDATE;

    IF NOT FOUND OR NOT public.can_access_branch(v_pkg.branch_id) THEN
      RETURN jsonb_build_object('success', false, 'error', 'PACKAGE_NOT_FOUND_OR_UNAUTHORIZED');
    END IF;

    IF v_pkg.status <> 'active' OR v_pkg.remaining_sessions <= 0 THEN
      RETURN jsonb_build_object('success', false, 'error', 'PACKAGE_UNAVAILABLE');
    END IF;

    v_next_sessions := GREATEST(0, v_pkg.remaining_sessions - 1);
    UPDATE public.salon_prepaid_packages
    SET remaining_sessions = v_next_sessions,
        status = CASE WHEN v_next_sessions = 0 THEN 'exhausted' ELSE status END,
        updated_at = now(),
        updated_by_staff_id = public.get_auth_staff_id()
    WHERE id = v_pkg.id;

    RETURN jsonb_build_object(
      'success', true,
      'type', 'package',
      'packageId', v_pkg.id,
      'remainingSessions', v_next_sessions
    );
  END IF;

  IF p_gift_card_id IS NOT NULL THEN
    SELECT * INTO v_gc
    FROM public.salon_gift_cards
    WHERE id = p_gift_card_id AND deleted_at IS NULL
    FOR UPDATE;

    IF NOT FOUND OR NOT public.can_access_branch(v_gc.branch_id) THEN
      RETURN jsonb_build_object('success', false, 'error', 'GIFT_CARD_NOT_FOUND_OR_UNAUTHORIZED');
    END IF;

    IF v_gc.status <> 'active' OR v_gc.remaining_centimes <= 0 THEN
      RETURN jsonb_build_object('success', false, 'error', 'GIFT_CARD_UNAVAILABLE');
    END IF;

    v_deducted := LEAST(v_gc.remaining_centimes, GREATEST(0, COALESCE(p_amount_centimes, 0)));
    v_next_remaining := GREATEST(0, v_gc.remaining_centimes - v_deducted);

    UPDATE public.salon_gift_cards
    SET remaining_centimes = v_next_remaining,
        status = CASE WHEN v_next_remaining = 0 THEN 'redeemed' ELSE status END,
        updated_at = now(),
        updated_by_staff_id = public.get_auth_staff_id()
    WHERE id = v_gc.id;

    RETURN jsonb_build_object(
      'success', true,
      'type', 'gift_card',
      'giftCardId', v_gc.id,
      'deductedCentimes', v_deducted,
      'remainingCentimes', v_next_remaining
    );
  END IF;

  RETURN jsonb_build_object('success', false, 'error', 'NO_REDEMPTION_TARGET');
END;
$function$
```

---

### Function / RPC: `register_device`

- **Kind**: `f`
- **Arguments**: `p_account_id uuid, p_branch_id uuid, p_hardware_id text, p_label text`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.register_device(p_account_id uuid, p_branch_id uuid, p_hardware_id text, p_label text DEFAULT 'New PC'::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_now         timestamptz := now();
    v_max_devices integer;
    v_active_cnt  integer;
    v_device_id   uuid;
BEGIN
    IF EXISTS (SELECT 1 FROM public.devices WHERE hardware_id = p_hardware_id) THEN
        RETURN jsonb_build_object('success', false, 'error', 'DEVICE_ALREADY_REGISTERED');
    END IF;

    SELECT pl.max_devices INTO v_max_devices
    FROM public.account_subscriptions sub
    JOIN public.subscription_plans pl ON pl.id = sub.plan_id
    WHERE sub.account_id = p_account_id LIMIT 1;

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'NO_SUBSCRIPTION_FOUND');
    END IF;

    SELECT COUNT(*) INTO v_active_cnt
    FROM public.devices WHERE account_id = p_account_id AND is_active = true;

    IF v_max_devices != -1 AND v_active_cnt >= v_max_devices THEN
        RAISE EXCEPTION 'DEVICE_LIMIT_REACHED: Your plan allows % device(s). Upgrade to add more PCs.', v_max_devices;
    END IF;

    INSERT INTO public.devices (account_id, branch_id, hardware_id, label, is_active, last_seen_at, registered_at)
    VALUES (p_account_id, p_branch_id, p_hardware_id, p_label, true, v_now, v_now)
    RETURNING id INTO v_device_id;

    RETURN jsonb_build_object(
        'success',    true,
        'device_id',  v_device_id,
        'account_id', p_account_id,
        'branch_id',  p_branch_id
    );
END;
$function$

```

---

### Function / RPC: `revoke_device`

- **Kind**: `f`
- **Arguments**: `p_device_id uuid, p_account_id uuid`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.revoke_device(p_device_id uuid, p_account_id uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_rows integer;
  v_auth_acc uuid := public.get_auth_account_id();
BEGIN
  IF v_auth_acc IS NULL OR v_auth_acc <> p_account_id THEN
    RETURN jsonb_build_object('success', false, 'error', 'UNAUTHORIZED');
  END IF;

  UPDATE public.devices
  SET is_active = false,
      revoked_at = now(),
      deleted_at = now(),
      updated_at = now(),
      updated_by_staff_id = public.get_auth_staff_id()
  WHERE id = p_device_id
    AND account_id = p_account_id
    AND deleted_at IS NULL;

  GET DIAGNOSTICS v_rows = ROW_COUNT;
  IF v_rows = 0 THEN
    RETURN jsonb_build_object('success', false, 'error', 'DEVICE_NOT_FOUND_OR_UNAUTHORIZED');
  END IF;

  RETURN jsonb_build_object('success', true, 'device_id', p_device_id);
END;
$function$

```

---

### Function / RPC: `salon_checkout_appointment`

- **Kind**: `f`
- **Arguments**: `p_appointment_id uuid, p_payment_method text, p_device_id text`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.salon_checkout_appointment(
  p_appointment_id uuid,
  p_payment_method text DEFAULT 'Cash'::text,
  p_device_id text DEFAULT NULL::text
)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_apt record;
  v_service record;
  v_staff record;
  v_cfg_default_comm numeric;
  v_cfg_retail_comm numeric;
  v_sale_id uuid;
  v_existing_sale_id uuid;
  v_method text := COALESCE(NULLIF(btrim(p_payment_method), ''), 'Cash');
  v_commission_rate numeric := 40;
  v_retail_comm_rate numeric := 10;
  v_commission_amount numeric := 0;
  v_retail_total numeric := 0;
  v_tip_amount numeric := 0;
  v_gross_total numeric := 0;
  v_period_label text;
  v_existing_payout record;
BEGIN
  SELECT * INTO v_apt
  FROM public.salon_appointments
  WHERE id = p_appointment_id
    AND deleted_at IS NULL
  FOR UPDATE;

  IF NOT FOUND OR NOT public.can_access_branch(v_apt.branch_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'APPOINTMENT_NOT_FOUND_OR_UNAUTHORIZED');
  END IF;

  SELECT id INTO v_existing_sale_id
  FROM public.salon_sales
  WHERE appointment_id = v_apt.id
    AND deleted_at IS NULL
    AND status = 'Completed'
  LIMIT 1;

  IF v_apt.is_paid AND v_existing_sale_id IS NOT NULL THEN
    RETURN jsonb_build_object(
      'success', true,
      'alreadySettled', true,
      'saleId', v_existing_sale_id,
      'appointmentId', v_apt.id
    );
  END IF;

  IF v_apt.service_id IS NOT NULL THEN
    SELECT * INTO v_service
    FROM public.salon_services
    WHERE id = v_apt.service_id AND deleted_at IS NULL
    LIMIT 1;
  END IF;

  IF v_apt.stylist_id IS NOT NULL THEN
    SELECT service_commission_rate, retail_commission_rate INTO v_staff
    FROM public.staff
    WHERE id = v_apt.stylist_id AND deleted_at IS NULL
    LIMIT 1;
  END IF;

  IF to_regclass('public.business_configs') IS NOT NULL THEN
    EXECUTE 'SELECT NULLIF(bc.category_settings->>''defaultCommissionPercent'', '''')::numeric, NULLIF(bc.category_settings->>''defaultRetailCommissionPercent'', '''')::numeric FROM public.business_configs bc WHERE bc.business_id = $1 LIMIT 1'
    INTO v_cfg_default_comm, v_cfg_retail_comm
    USING v_apt.business_id;
  END IF;

  v_commission_rate := COALESCE(
    v_service.commission_percent,
    v_staff.service_commission_rate,
    v_cfg_default_comm,
    40
  );
  v_retail_comm_rate := COALESCE(
    v_staff.retail_commission_rate,
    v_cfg_retail_comm,
    10
  );

  v_retail_total := GREATEST(0, COALESCE(v_apt.retail_products_total, 0));
  v_tip_amount := GREATEST(0, COALESCE(v_apt.tip_amount, 0));
  v_gross_total := GREATEST(0, COALESCE(v_apt.price, 0)) + v_retail_total + v_tip_amount;

  INSERT INTO public.salon_sales (
    account_id, business_id, branch_id, staff_id, device_id,
    appointment_id, client_id, client_name, subtotal, tip_centimes,
    total_amount, payment_method, status, source_type, stylist_id, stylist_name, notes
  ) VALUES (
    v_apt.account_id, v_apt.business_id, v_apt.branch_id, public.get_auth_staff_id(), p_device_id,
    v_apt.id, v_apt.client_id, v_apt.client_name,
    GREATEST(0, COALESCE(v_apt.price, 0)) + v_retail_total,
    ROUND(v_tip_amount * 100)::bigint,
    v_gross_total, v_method, 'Completed', 'appointment', v_apt.stylist_id, v_apt.staff_name,
    'Salon Checkout — Stylist: ' || v_apt.staff_name
  ) RETURNING id INTO v_sale_id;

  INSERT INTO public.salon_sale_items (
    account_id, business_id, branch_id, staff_id, device_id,
    sale_id, item_type, item_ref_id, item_name, quantity, unit_price, total_price, stylist_id
  ) VALUES (
    v_apt.account_id, v_apt.business_id, v_apt.branch_id, public.get_auth_staff_id(), p_device_id,
    v_sale_id, 'service', v_apt.service_id, v_apt.service_name, 1,
    COALESCE(v_apt.price, 0), COALESCE(v_apt.price, 0), v_apt.stylist_id
  );

  UPDATE public.salon_appointments
  SET status = 'Completed',
      is_paid = true,
      payment_method = v_method,
      consumables_deducted = true,
      deposit_status = CASE
        WHEN COALESCE(deposit_centimes, 0) > 0 AND deposit_status IN ('held', 'paid') THEN 'applied'
        ELSE deposit_status
      END,
      sale_id = v_sale_id,
      updated_at = now(),
      updated_by_staff_id = public.get_auth_staff_id()
  WHERE id = v_apt.id;

  IF v_apt.client_id IS NOT NULL THEN
    UPDATE public.salon_clients
    SET total_visits = COALESCE(total_visits, 0) + 1,
        total_spent = COALESCE(total_spent, 0) + v_gross_total,
        last_visit_date = COALESCE(v_apt.appointment_date, CURRENT_DATE),
        loyalty_points = COALESCE(loyalty_points, 0) + FLOOR(v_gross_total / 1000)::integer * 10,
        updated_at = now(),
        updated_by_staff_id = public.get_auth_staff_id()
    WHERE id = v_apt.client_id
      AND deleted_at IS NULL;
  END IF;

  v_period_label := to_char(COALESCE(v_apt.appointment_date, CURRENT_DATE), 'YYYY-MM-01') || '..' ||
                    to_char((date_trunc('month', COALESCE(v_apt.appointment_date, CURRENT_DATE)) + interval '1 month - 1 day')::date, 'YYYY-MM-DD');
  v_commission_amount := ROUND((COALESCE(v_apt.price, 0) * v_commission_rate) / 100.0, 2);

  IF v_apt.stylist_id IS NOT NULL THEN
    SELECT * INTO v_existing_payout
    FROM public.salon_stylist_payouts
    WHERE branch_id = v_apt.branch_id
      AND stylist_id = v_apt.stylist_id
      AND period_label = v_period_label
      AND status IN ('Pending', 'Approved')
      AND deleted_at IS NULL
    ORDER BY created_at DESC
    LIMIT 1
    FOR UPDATE;

    IF FOUND THEN
      UPDATE public.salon_stylist_payouts
      SET services_count = COALESCE(services_count, 0) + 1,
          gross_revenue_dzd = COALESCE(gross_revenue_dzd, 0) + COALESCE(v_apt.price, 0),
          commission_amount_dzd = COALESCE(commission_amount_dzd, 0) + v_commission_amount,
          total_payout_dzd = COALESCE(total_payout_dzd, COALESCE(commission_amount_dzd, 0)) + v_commission_amount,
          updated_at = now(),
          updated_by_staff_id = public.get_auth_staff_id()
      WHERE id = v_existing_payout.id;
    ELSE
      INSERT INTO public.salon_stylist_payouts (
        account_id, business_id, branch_id, staff_id, device_id,
        stylist_id, stylist_name, period_label, services_count,
        gross_revenue_dzd, commission_rate, commission_amount_dzd,
        retail_commission_rate, total_payout_dzd, status
      ) VALUES (
        v_apt.account_id, v_apt.business_id, v_apt.branch_id, public.get_auth_staff_id(), p_device_id,
        v_apt.stylist_id, v_apt.staff_name, v_period_label, 1,
        COALESCE(v_apt.price, 0), v_commission_rate, v_commission_amount,
        v_retail_comm_rate, v_commission_amount, 'Pending'
      );
    END IF;
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'saleId', v_sale_id,
    'appointmentId', v_apt.id
  );
END;
$function$

```

---

### Function / RPC: `set_staff_pin`

- **Kind**: `f`
- **Arguments**: `p_staff_id uuid, p_new_pin text`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.set_staff_pin(p_staff_id uuid, p_new_pin text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_account_id uuid;
  v_clean_pin text := trim(COALESCE(p_new_pin, ''));
BEGIN
  v_account_id := public.get_auth_account_id();
  IF v_account_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'UNAUTHENTICATED');
  END IF;

  IF length(v_clean_pin) < 4 THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_PIN_LENGTH');
  END IF;

  IF NOT public.is_tenant_admin() AND NOT EXISTS (
    SELECT 1 FROM public.staff s
    WHERE s.id = p_staff_id
      AND s.account_id = v_account_id
      AND s.auth_user_id = (SELECT auth.uid())
      AND s.deleted_at IS NULL
  ) THEN
    RETURN jsonb_build_object('success', false, 'error', 'FORBIDDEN_PIN_UPDATE');
  END IF;

  UPDATE public.staff
  SET pin_hash = crypt(v_clean_pin, gen_salt('bf')),
      updated_at = now(),
      updated_by_staff_id = public.get_auth_staff_id()
  WHERE id = p_staff_id
    AND account_id = v_account_id
    AND deleted_at IS NULL;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'STAFF_NOT_FOUND');
  END IF;

  RETURN jsonb_build_object('success', true);
END;
$function$

```

---

### Function / RPC: `set_updated_at`

- **Kind**: `f`
- **Arguments**: `(none)`
- **Returns**: `trigger`
- **Security Definer**: `false`

```sql
CREATE OR REPLACE FUNCTION public.set_updated_at()
 RETURNS trigger
 LANGUAGE plpgsql
AS $function$
BEGIN
    NEW.updated_at := now();
    RETURN NEW;
END;
$function$

```

---

### Function / RPC: `trading_convert_commercial_doc`

- **Kind**: `f`
- **Arguments**: `p_source_doc_id uuid, p_target_type text, p_new_doc_number text`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.trading_convert_commercial_doc(p_source_doc_id uuid, p_target_type text, p_new_doc_number text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_src record;
  v_new_id uuid;
BEGIN
  SELECT * INTO v_src FROM public.trading_commercial_docs WHERE id = p_source_doc_id AND deleted_at IS NULL FOR UPDATE;
  IF NOT FOUND OR NOT public.can_access_branch(v_src.branch_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'DOC_NOT_FOUND_OR_UNAUTHORIZED');
  END IF;

  INSERT INTO public.trading_commercial_docs (
    account_id, business_id, branch_id, staff_id,
    doc_type, doc_number, doc_date, client_id, client_name, depot_id,
    status, payment_method, payment_status,
    total_ht, total_tva, timbre_fiscal, total_ttc, paid_amount,
    linked_doc_id, linked_doc_number, items, notes
  ) VALUES (
    v_src.account_id, v_src.business_id, v_src.branch_id, public.get_auth_staff_id(),
    p_target_type, p_new_doc_number, CURRENT_DATE, v_src.client_id, v_src.client_name, v_src.depot_id,
    CASE WHEN p_target_type = 'bl' THEN 'Delivered' WHEN p_target_type = 'facture' THEN 'Validated' ELSE 'Draft' END,
    v_src.payment_method, 'Unpaid',
    v_src.total_ht, v_src.total_tva, v_src.timbre_fiscal, v_src.total_ttc, 0,
    v_src.id, v_src.doc_number, v_src.items, v_src.notes
  ) RETURNING id INTO v_new_id;

  UPDATE public.trading_commercial_docs
  SET status = CASE WHEN p_target_type = 'bl' THEN 'Delivered' ELSE 'Validated' END,
      updated_at = now()
  WHERE id = v_src.id;

  RETURN jsonb_build_object('success', true, 'newDocId', v_new_id);
END;
$function$

```

---

### Function / RPC: `verify_license_key`

- **Kind**: `f`
- **Arguments**: `p_lookup_key text, p_hardware_id text, p_label text`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.verify_license_key(p_lookup_key text, p_hardware_id text, p_label text DEFAULT NULL::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_voucher        record;
    v_clean_key      text;
    v_plan_name      text := 'Standard';
    v_max_branches   int  := 10;
    v_max_businesses int  := 1;
BEGIN
    v_clean_key := UPPER(TRIM(COALESCE(p_lookup_key, '')));

    IF v_clean_key = '' THEN
        RETURN jsonb_build_object(
            'valid', false,
            'message', 'La clé de licence ne peut pas être vide.'
        );
    END IF;

    -- 1. Look up voucher in license_vouchers joined with subscription_plans
    SELECT 
        v.id,
        v.code,
        v.is_redeemed,
        v.redeemed_by,
        p.name AS plan_name,
        COALESCE(p.max_branches, 10)   AS max_branches,
        COALESCE(p.max_businesses, 1)  AS max_businesses
    INTO v_voucher
    FROM public.license_vouchers v
    LEFT JOIN public.subscription_plans p ON p.id = v.plan_id
    WHERE UPPER(TRIM(v.code)) = v_clean_key
    LIMIT 1;

    -- 2. Not found
    IF NOT FOUND THEN
        RETURN jsonb_build_object(
            'valid', false,
            'message', 'Clé de licence ou code voucher introuvable.'
        );
    END IF;

    v_plan_name      := COALESCE(v_voucher.plan_name, 'Standard');
    v_max_branches   := COALESCE(v_voucher.max_branches, 10);
    v_max_businesses := COALESCE(v_voucher.max_businesses, 1);

    -- 3. Voucher already redeemed by an account -> Expansion Flow
    IF v_voucher.is_redeemed THEN
        RETURN jsonb_build_object(
            'valid',          true,
            'is_assigned',    true,
            'tenant_id',      v_voucher.redeemed_by,
            'license_id',     v_voucher.id,
            'plan_name',      v_plan_name,
            'max_branches',   v_max_branches,
            'max_businesses', v_max_businesses,
            'message',        'Clé valide (déjà associée à un compte).'
        );
    END IF;

    -- 4. Fresh unredeemed voucher -> Genesis / Owner Onboarding Flow
    RETURN jsonb_build_object(
        'valid',          true,
        'is_assigned',    false,
        'tenant_id',      NULL,
        'license_id',     v_voucher.id,
        'plan_name',      v_plan_name,
        'max_branches',   v_max_branches,
        'max_businesses', v_max_businesses,
        'message',        'Clé de licence valide.'
    );
END;
$function$

```

---

### Function / RPC: `verify_staff_pin`

- **Kind**: `f`
- **Arguments**: `p_branch_id uuid, p_pin text`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.verify_staff_pin(p_branch_id uuid, p_pin text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
  v_account_id uuid;
  v_staff record;
BEGIN
  v_account_id := public.get_auth_account_id();
  IF v_account_id IS NULL THEN
    RETURN jsonb_build_object('success', false, 'error', 'UNAUTHENTICATED');
  END IF;

  IF NOT public.can_access_branch(p_branch_id) THEN
    RETURN jsonb_build_object('success', false, 'error', 'BRANCH_ACCESS_DENIED');
  END IF;

  SELECT s.id, s.full_name, s.email, s.role, s.business_id, s.branch_id
  INTO v_staff
  FROM public.staff s
  WHERE s.account_id = v_account_id
    AND s.is_active = true
    AND s.deleted_at IS NULL
    AND s.pin_hash IS NOT NULL
    AND s.pin_hash = crypt(p_pin, s.pin_hash)
    AND (
      s.role IN ('owner', 'agency_director')
      OR s.branch_id = p_branch_id
      OR EXISTS (
        SELECT 1 FROM public.staff_branch_assignments sba
        WHERE sba.staff_id = s.id AND sba.branch_id = p_branch_id AND sba.deleted_at IS NULL
      )
    )
  LIMIT 1;

  IF NOT FOUND THEN
    RETURN jsonb_build_object('success', false, 'error', 'INVALID_PIN');
  END IF;

  RETURN jsonb_build_object(
    'success', true,
    'staff', jsonb_build_object(
      'id', v_staff.id,
      'full_name', v_staff.full_name,
      'email', v_staff.email,
      'role', v_staff.role,
      'business_id', v_staff.business_id,
      'branch_id', COALESCE(v_staff.branch_id, p_branch_id)
    )
  );
END;
$function$

```

---

### Function / RPC: `verify_voucher_code`

- **Kind**: `f`
- **Arguments**: `p_voucher_code text`
- **Returns**: `jsonb`
- **Security Definer**: `true`

```sql
CREATE OR REPLACE FUNCTION public.verify_voucher_code(p_voucher_code text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'pg_temp'
AS $function$
DECLARE
    v_voucher record;
BEGIN
    IF p_voucher_code IS NULL OR TRIM(p_voucher_code) = '' THEN
        RETURN jsonb_build_object('success', false, 'error', 'EMPTY_CODE');
    END IF;

    SELECT id, plan_id, duration_months, is_redeemed, redeemed_by
    INTO v_voucher
    FROM public.license_vouchers
    WHERE UPPER(TRIM(code)) = UPPER(TRIM(p_voucher_code));

    IF NOT FOUND THEN
        RETURN jsonb_build_object('success', false, 'error', 'INVALID_VOUCHER_CODE');
    END IF;

    RETURN jsonb_build_object(
        'success',     true,
        'is_valid',    true,
        'is_redeemed', v_voucher.is_redeemed,
        'redeemed_by', v_voucher.redeemed_by,
        'duration',    v_voucher.duration_months
    );
END;
$function$

```

---
