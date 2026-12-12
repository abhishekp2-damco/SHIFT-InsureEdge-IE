-- SOTP-145: Producer Non-Resident State pop-up captures the P&C licensing requirement and
-- its conditional licenses (Combined => one combined license; Separate => PL + CL licenses).
ALTER TABLE producer_nr_state ADD COLUMN IF NOT EXISTS pc_licensing_requirement varchar(20);
ALTER TABLE producer_nr_state ADD COLUMN IF NOT EXISTS plcl_combined_license   varchar(10);
ALTER TABLE producer_nr_state ADD COLUMN IF NOT EXISTS pl_license              varchar(10);
ALTER TABLE producer_nr_state ADD COLUMN IF NOT EXISTS cl_license              varchar(10);

-- SOTP-125: Territories Assigned is a multi-select of all US states stored comma-separated.
ALTER TABLE temp_adjuster ALTER COLUMN territories_assigned TYPE varchar(1000);
