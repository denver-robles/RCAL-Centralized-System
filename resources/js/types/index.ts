export type Role = 'admin' | 'chancery' | 'parish_staff' | 'clergy' | 'viewer' | 'parishioner';

export type SacramentType = 'baptism' | 'confirmation' | 'marriage' | 'death';

export type RequestStatus =
    | 'pending'
    | 'verified'
    | 'approved'
    | 'awaiting_payment'
    | 'processing'
    | 'ready'
    | 'out_for_delivery'
    | 'issued'
    | 'rejected'
    | 'cancelled';

export type DocumentRequestStatus =
    | 'submitted'
    | 'under_review'
    | 'record_not_found'
    | 'processing'
    | 'ready'
    | 'out_for_delivery'
    | 'completed'
    | 'rejected'
    | 'cancelled';

export type ScheduleStatus =
    | 'requested'
    | 'on_hold'
    | 'processing'
    | 'scheduled'
    | 'confirmed'
    | 'completed'
    | 'cancelled';

export type ScheduleType =
    | 'baptism'
    | 'confirmation'
    | 'wedding'
    | 'matrimony'
    | 'funeral'
    | 'blessing'
    | 'sponsored_mass'
    | 'bone_transfer'
    | 'eucharist'
    | 'anointing'
    | 'reconciliation'
    | 'meeting'
    | 'office_activity'
    | 'other';

export interface User {
    id: number;
    username: string;
    email: string;
    display_name: string;
    first_name?: string | null;
    middle_name?: string | null;
    last_name?: string | null;
    name_suffix?: string | null;
    date_of_birth?: string | null;
    role: Role;
    role_label: string;
    is_staff: boolean;
    is_admin?: boolean;
    is_parishioner: boolean;
    is_archdiocese_wide: boolean;
    can_issue_certificates: boolean;
    home_parish_id: number | null;
    home_parish_name?: string | null;
    home_parish?: Parish | null;
    is_active?: boolean;
    identity_status?: 'unverified' | 'pending' | 'verified' | 'requires_input';
    id_verified_at?: string | null;
    extracted_id_type?: string | null;
    id_number_masked?: string | null;
    has_face_reference?: boolean;
    is_active?: boolean;
    phone?: string | null;
    postal_address?: string | null;
    created_at?: string | null;
    last_login_at?: string | null;
}

export interface Vicariate {
    id: number;
    name: string;
    description?: string | null;
}

export interface Parish {
    id: number;
    name: string;
    patron_saint?: string | null;
    feast_day?: string | null;
    vicariate_id: number;
    vicariate?: Vicariate;
    address?: string | null;
    municipality?: string | null;
    city_municipality?: string | null;
    contact_number?: string | null;
    phone?: string | null;
    email?: string | null;
    established_year?: number | null;
    is_active: boolean;
}

export interface Clergy {
    id: number;
    first_name: string;
    middle_name?: string | null;
    last_name: string;
    suffix?: string | null;
    title: string;
    sex: string;
    full_name: string;
    titled_name: string;
    category?: string;
    ordination_date?: string | null;
    status: string;
    is_active: boolean;
    assignments?: Array<{
        is_current: boolean;
        role?: string | null;
        parish?: Parish | null;
    }>;
}

export interface Person {
    id: number;
    first_name: string;
    middle_name?: string | null;
    last_name: string;
    suffix?: string | null;
    sex: 'male' | 'female';
    full_name: string;
    sort_name: string;
    date_of_birth?: string | null;
    place_of_birth?: string | null;
    date_of_death?: string | null;
    father_name?: string | null;
    mother_name?: string | null;
    parent_names?: string;
}

export interface CanonicalAnnotation {
    id: number;
    record_id: number;
    annotation_type: string;
    note_text: string;
    event_date?: string | null;
    decree_reference?: string | null;
    reference_record_id?: number | null;
    annotated_by_user_id?: number | null;
    annotated_at?: string | null;
    created_at: string;
    annotated_by_user?: {
        id: number;
        username: string;
        display_name: string;
    };
}

export interface SacramentalRecord {
    id: number;
    person_id: number;
    person: Person;
    spouse_person_id?: number | null;
    spouse?: Person | null;
    sacrament_type: SacramentType;
    event_date: string;
    book_number: number;
    page_number: number;
    line_number?: number | null;
    entry_number: number;
    citation: string;
    originating_parish_id: number;
    originating_parish?: Parish;
    performed_by_clergy_id?: number | null;
    performed_by_clergy?: Clergy | null;
    legitimacy?: string | null;
    godparents?: string | null;
    witnesses?: string | null;
    place_of_event?: string | null;
    register_notes?: string | null;
    book_data?: Record<string, any> | null;
    status: 'registered' | 'annotated' | 'voided';
    is_shared_globally?: boolean;
    created_at: string;
    annotations?: CanonicalAnnotation[];
}

export interface CertificateRequest {
    id: number;
    record_id: number;
    record?: SacramentalRecord;
    requester_user_id?: number | null;
    requester_name: string;
    requester_contact?: string | null;
    purpose?: string | null;
    status: RequestStatus;
    certificate_number?: string | null;
    verification_token?: string | null;
    verified_by_user_id?: number | null;
    verified_at?: string | null;
    approved_by_user_id?: number | null;
    approved_at?: string | null;
    issued_by_user_id?: number | null;
    issued_at?: string | null;
    rejected_by_user_id?: number | null;
    rejected_at?: string | null;
    rejection_reason?: string | null;
    linked_document_request?: DocumentRequest | null;
    created_at: string;
}

export interface DocumentRequest {
    id: number;
    tracking_code: string;
    parishioner_id: number;
    parishioner?: User | null;
    targeted_parish_id?: number | null;
    targeted_parish?: Parish | null;
    sacrament_type: SacramentType;
    name_on_record: string;
    date_of_birth: string;
    father_name?: string | null;
    mother_name?: string | null;
    date_of_sacrament?: string | null;
    place_of_sacrament?: string | null;
    parents_or_spouse?: string | null;
    relationship_to_owner?: string | null;
    purpose?: string | null;
    status: DocumentRequestStatus;
    matched_record_id?: number | null;
    matched_record?: SacramentalRecord | null;
    certificate_request_id?: number | null;
    certificate_request?: CertificateRequest | null;
    id_document_path?: string | null;
    consent_given_at?: string | null;
    verification_hash?: string | null;
    rejection_reason?: string | null;
    cancellation_reason?: string | null;
    internal_note?: string | null;
    issued_at?: string | null;
    created_at: string;
}

export interface Venue {
    id: number;
    parish_id: number;
    name: string;
    capacity?: number | null;
    description?: string | null;
    is_active: boolean;
}

export interface ScheduleAttachment {
    id: number;
    sacrament_schedule_id: number;
    document_type: string;
    file_path: string;
    view_url?: string;
    download_url?: string;
    created_at?: string;
}

export interface SacramentSetting {
    id?: number;
    parish_id?: number;
    sacrament_type: string;
    is_available: boolean;
    allowed_days?: string[] | null;
    time_slots: string[];
}

export interface SacramentSchedule {
    id: number;
    parish_id: number;
    parish?: Parish;
    venue_id?: number | null;
    venue?: Venue | null;
    presiding_clergy_id?: number | null;
    presiding_clergy?: Clergy | null;
    requested_clergy_id?: number | null;
    requested_clergy?: Clergy | null;
    requester_user_id?: number | null;
    requester_user?: User | null;
    sacrament_type: ScheduleType;
    title: string;
    description?: string | null;
    starts_at: string;
    ends_at: string;
    status: ScheduleStatus;
    requester_name?: string | null;
    requester_contact?: string | null;
    requester_email?: string | null;
    requester_relationship?: string | null;
    requester_address?: string | null;
    alternative_starts_at?: string | null;
    specific_data?: Record<string, any> | null;
    baptism_type?: 'regular' | 'solo' | string | null;
    amount?: number | null;
    donation_amount?: number | null;
    payment_method?: string | null;
    payment_receipt_path?: string | null;
    payment_status?: string | null;
    payment_amount?: number | string | null;
    payment_reference?: string | null;
    paid_at?: string | null;
    payment_recorded_by?: number | null;
    payment_recorder?: User | null;
    payment_notes?: string | null;
    expected_attendees?: number | null;
    record_id?: number | null;
    record?: SacramentalRecord | null;
    cancellation_reason?: string | null;
    notes?: string | null;
    staff_notes?: string | null;
    document_checklist?: Record<string, boolean> | null;
    certificate_submission_mode?: 'online' | 'follow_up_office' | string | null;
    attachments?: ScheduleAttachment[];
    formatted_time?: string;
    formatted_date?: string;
    created_at: string;
}

export interface AuditLog {
    id: number;
    user_id?: number | null;
    actor_username?: string | null;
    action: string;
    subject_type?: string | null;
    subject_id?: number | null;
    subject_label?: string | null;
    old_values?: Record<string, unknown> | null;
    new_values?: Record<string, unknown> | null;
    ip_address?: string | null;
    request_path?: string | null;
    request_method?: string | null;
    note?: string | null;
    created_at: string;
}

export interface CertificateTemplate {
    id: number;
    name: string;
    sacrament_type: 'baptism' | 'confirmation';
    filename: string;
    placeholders: string[];
    locked_elements?: string[] | null;
    paper_size: 'short' | 'a4';
    parish_id: number;
    parish?: Parish;
    created_at: string;
    updated_at: string;
}

export type AccountType = 'asset' | 'liability' | 'equity' | 'revenue' | 'expense';
export type TransactionType = 'receipt' | 'check' | 'deposit';
export type TransactionStatus = 'draft' | 'pending_approval' | 'posted';

export interface ChartOfAccount {
    id: number;
    code: string;
    title: string;
    type: AccountType;
    default_amount?: number | string | null;
    is_active: boolean;
    created_at?: string;
    updated_at?: string;
}

export interface TransactionLine {
    id: number;
    transaction_id: number;
    chart_of_account_id: number;
    debit_amount: number | string;
    credit_amount: number | string;
    notes?: string | null;
    account?: ChartOfAccount;
    created_at?: string;
    updated_at?: string;
}

export interface Transaction {
    id: number;
    parish_id?: number | null;
    reference_no: string;
    transaction_date: string;
    type: TransactionType;
    contact_name?: string | null;
    description?: string | null;
    status: TransactionStatus;
    total_amount?: number | string | null;
    prepared_by?: number | null;
    checked_by?: number | null;
    approved_by?: number | null;
    preparer?: User;
    checker?: User;
    approver?: User;
    parish?: Parish;
    lines?: TransactionLine[];
    created_at?: string;
    updated_at?: string;
}

export interface ParishionerCertificate {
    id: number;
    sacramental_record_id?: number | null;
    sacramental_record?: SacramentalRecord | null;
    parish_id: number;
    parish?: Parish | null;
    uploaded_by_user_id: number;
    uploaded_by?: User | null;
    parishioner_name: string;
    sacrament_type: string;
    certificate_number?: string | null;
    citation?: string | null;
    event_date?: string | null;
    father_name?: string | null;
    mother_name?: string | null;
    spouse_name?: string | null;
    file_name: string;
    file_size: number;
    mime_type: string;
    remarks?: string | null;
    is_shared_globally: boolean;
    formatted_file_size?: string;
    created_at: string;
    updated_at?: string;
}

export type PageProps<T extends Record<string, unknown> = Record<string, unknown>> = T & {
    auth: {
        user: User | null;
    };
    flash: {
        status?: string | null;
        success?: string | null;
        error?: string | null;
        warning?: string | null;
        dev_password?: string | null;
        registered_email?: string | null;
        registered_name?: string | null;
    };
    curia: {
        name: string;
        operating_hours: string;
        current_date: string;
    };
    inactivityTimeoutMinutes?: number;
};
