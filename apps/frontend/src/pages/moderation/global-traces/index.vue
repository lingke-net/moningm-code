<template>
	<GlobalDetailTracesList />
</template>

<script setup lang="ts">
import GlobalDetailTracesList from '~/components/ui/moderation/GlobalDetailTracesList.vue'
import { useModerationChinese } from '~/composables/moderation-chinese'

const t = useModerationChinese()
useHead({ title: t('global-detail-traces.title', '全局详情追踪 - Moningm') })
</script>
