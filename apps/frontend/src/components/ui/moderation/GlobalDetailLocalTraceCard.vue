<template>
	<div class="rounded-lg border border-divider bg-bg-raised p-3">
		<div class="flex flex-wrap items-start justify-between gap-3">
			<div class="min-w-0">
				<p class="m-0 break-words font-semibold text-contrast">
					{{ trace.project_name }}
				</p>
				<p class="m-0 mt-1 text-sm text-secondary">
					<IssueDetailPath :segments="[trace.version_number, trace.file_name, trace.jar]" />
				</p>
			</div>
			<div class="flex flex-wrap items-center gap-2">
				<template v-if="trace.local_status !== 'pending'">
					<span class="text-sm text-secondary">{{ t('local', '本地') }}</span>
					<Badge
						:type="verdictLabel(trace.local_status)"
						:color="verdictColor(trace.local_status)"
					/>
				</template>
				<ButtonLink :to="localTraceLink">
					<ExternalIcon aria-hidden="true" />
					{{ t('view', '查看') }}
				</ButtonLink>
			</div>
		</div>
	</div>
</template>

<script setup lang="ts">
import type { Labrinth } from '@modrinth/api-client'
import { ExternalIcon } from '@modrinth/assets'
import { Badge, ButtonLink } from '@modrinth/ui'

import IssueDetailPath from '~/components/ui/moderation/IssueDetailPath.vue'
import { useModerationChinese } from '~/composables/moderation-chinese'

const t = useModerationChinese()
const props = defineProps<{
	trace: Labrinth.TechReview.Internal.GlobalIssueDetailTrace
}>()

const localTraceLink = computed(
	() =>
		`/moderation/project-review?project=${encodeURIComponent(props.trace.project_id)}&highlightTrace=${encodeURIComponent(
			props.trace.detail_id,
		)}`,
)

function verdictLabel(verdict: Labrinth.TechReview.Internal.DelphiReportIssueStatus) {
	switch (verdict) {
		case 'safe':
			return t('safe-verdict', '安全')
		case 'unsafe':
			return t('unsafe-verdict', '不安全')
		case 'pending':
			return t('pending-verdict', '待处理')
	}
}

function verdictColor(verdict: Labrinth.TechReview.Internal.DelphiReportIssueStatus) {
	switch (verdict) {
		case 'safe':
			return 'green'
		case 'unsafe':
			return 'red'
		case 'pending':
			return 'orange'
	}
}
</script>
