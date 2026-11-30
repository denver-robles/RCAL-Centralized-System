import React from 'react';
import { Head } from '@inertiajs/react';
import PortalLayout from '@/Layouts/PortalLayout';
import AnalyticsWorkspace, { AnalyticsDataProps } from '@/Components/AnalyticsWorkspace';

export default function AnalyticsIndex(props: AnalyticsDataProps) {
    return (
        <PortalLayout
            title="Parish & Curia Analytics"
            subtitle="Descriptive metrics, predictive sacrament forecasting, and financial account breakdowns."
            activeTab="analytics"
        >
            <Head title="Analytics â€” RCAL PIMS" />
            <AnalyticsWorkspace basePath="/analytics" {...props} />
        </PortalLayout>
    );
}
