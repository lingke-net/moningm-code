<template>
	<Section heading="兼容性" :target="{ kind: 'compatibility' }">
		<dl class="m-0 grid grid-cols-[max-content_minmax(0,1fr)] gap-x-3 gap-y-2.5">
			<dt class="text-sm font-medium text-secondary">游戏版本</dt>
			<dd class="m-0 flex flex-wrap items-start gap-1">
				<TagItem
					v-for="version in gameVersions"
					:key="version"
					class="!border-surface-4 !bg-surface-3 !text-secondary"
					>{{ version }}</TagItem
				>
				<span v-if="compatibilityError">Unavailable</span>
				<span v-else-if="gameVersions.length === 0">暂无版本</span>
			</dd>
			<dt class="text-sm font-medium text-secondary">Platforms</dt>
			<dd class="m-0 flex flex-wrap items-start gap-1">
				<TagItem
					v-for="loader in project?.loaders"
					:key="loader"
					:style="`--_color: var(--color-platform-${loader})`"
				>
					<component
						:is="getLoaderIcon(loader)"
						v-if="loader !== 'mrpack' && getLoaderIcon(loader)"
						aria-hidden="true"
					/>
					{{ loaderName(loader) }}
				</TagItem>
				<span v-if="!project?.loaders.length">暂无平台</span>
			</dd>
			<template v-if="requiresEnvironmentInfo(project?.project_types ?? [])">
				<dt class="text-sm font-medium text-secondary">Environments</dt>
				<dd class="m-0 flex flex-wrap items-start gap-1">
					<TagItem
						v-for="environment in project?.environment"
						:key="environment"
						class="max-w-full !text-wrap !border-surface-4 !bg-surface-3 !text-secondary"
						>{{ environmentLabels[environment] }}</TagItem
					>
					<span v-if="!project?.environment?.length">暂无环境</span>
				</dd>
			</template>
		</dl>
	</Section>
</template>

<script setup lang="ts">
import { getLoaderIcon } from '@modrinth/assets'
import { requiresEnvironmentInfo } from '@modrinth/moderation'
import { injectTags, TagItem } from '@modrinth/ui'
import { formatVersionsForDisplay } from '@modrinth/utils'

import { injectProjectReviewPageContext } from '~/providers/project-review'

import Section from '../section.vue'
import { loaderName } from '../tag-labels'

const environmentLabels = {
	client_only: '仅客户端',
	server_only: '仅服务端，单人游戏也可用',
	singleplayer_only: '仅单人游戏',
	dedicated_server_only: '仅服务端',
	client_and_server: '客户端与服务端均需要',
	client_only_server_optional: '客户端与服务端，服务端可选',
	server_only_client_optional: '客户端与服务端，客户端可选',
	client_or_server: '客户端与服务端，两端均可选',
	client_or_server_prefers_both: '客户端与服务端，推荐两端都安装',
	unknown: '未知环境',
}

const { project, projectV2, compatibilityError } = injectProjectReviewPageContext()

const tags = injectTags(null)
const gameVersions = computed(() => {
	const versions = projectV2.value?.game_versions ?? []
	return tags?.gameVersions.value?.length
		? formatVersionsForDisplay(versions, tags.gameVersions.value)
		: versions
})
</script>
