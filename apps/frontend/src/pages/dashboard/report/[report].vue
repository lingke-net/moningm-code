<template>
	<ReportView
		:auth="auth"
		:report-id="reportId"
		:breadcrumbs-stack="[
			{ href: '/dashboard/reports', label: formatMessage(messages.activeReportsTitle) },
		]"
	/>
</template>
<script setup>
import { defineMessages, useVIntl } from '@modrinth/ui'

import ReportView from '~/components/ui/report/ReportView.vue'

const { formatMessage } = useVIntl()

const messages = defineMessages({
	activeReportsTitle: {
		id: 'dashboard.reports.active-title',
		defaultMessage: '进行中的举报',
	},
	reportTitle: {
		id: 'dashboard.report.title',
		defaultMessage: '举报 {id}',
	},
})

const auth = await useAuth()
const reportId = useRouteId('report')

useHead({
	title: () => `${formatMessage(messages.reportTitle, { id: reportId })} - Moningm`,
})
</script>
