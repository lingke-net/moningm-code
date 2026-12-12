<template>
	<div class="review-details -mt-1 min-w-0 pb-10 text-sm text-secondary">
		<p v-if="isLoading" role="status" class="m-0">
			{{ t('project-review.project-info.loading', '加载中……') }}
		</p>
		<div v-else-if="error" role="alert">
			<p class="m-0">{{ t('project-review.project-info.load-error', '无法加载项目数据') }}</p>
			<Button @click="refresh">{{ t('project-review.project-info.retry', '重试') }}</Button>
		</div>
		<p v-else-if="!project" class="m-0">
			{{ t('project-review.project-info.no-project-selected', '未选择项目') }}
		</p>
		<template v-else>
			<Title />
			<Slug />
			<Icon />
			<Summary />
			<License v-if="!project.minecraft_server" />
			<Tags />
			<Links />
			<Compatibility v-if="!project.minecraft_server" />
			<ServerDetails v-if="project.minecraft_server" />
			<Members />
			<Details />
		</template>
	</div>
</template>

<script setup lang="ts">
import { Button } from '@modrinth/ui'

import { useModerationChinese } from '~/composables/moderation-chinese'
import { injectProjectReviewPageContext } from '~/providers/project-review'

import Members from './members/index.vue'
import Compatibility from './project/compatibility.vue'
import Details from './project/details.vue'
import Icon from './project/icon.vue'
import License from './project/license.vue'
import Links from './project/links.vue'
import ServerDetails from './project/server-details.vue'
import Slug from './project/slug.vue'
import Summary from './project/summary.vue'
import Tags from './project/tags.vue'
import Title from './project/title.vue'

const t = useModerationChinese()
const { project, isLoading, error, refresh } = injectProjectReviewPageContext()
</script>

<style scoped>
.review-details > :deep(.review-section:first-child) {
	@apply border-t-0;
}
.review-details :deep(.review-badge) {
	@apply rounded bg-button-bg px-1.5 py-0.5 text-[0.6875rem];
}
</style>
