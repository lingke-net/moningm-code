<template>
	<div>
		<NormalPage sidebar="left">
			<template #header>
				<h1 class="m-0 text-3xl font-semibold">管理中心</h1>
			</template>
			<template #sidebar>
				<NavStack
					aria-label="Admin navigation"
					:items="[
						{ type: 'heading', label: '查询' },
						{
							link: '/admin/file_lookup',
							label: '文件核查',
							icon: FileSearchCornerIcon,
						},
						{
							link: '/admin/user_lookup',
							label: '用户核查',
							icon: UserSearchIcon,
							shown: admin,
						},
						{
							type: 'heading',
							label: '管理',
							shown: admin,
						},
						{
							link: '/admin/analytics/events',
							label: '分析事件',
							icon: ChartIcon,
							shown: admin,
						},
						{
							link: '/admin/copyright-archives',
							label: '版权档案',
							icon: FileSearchCornerIcon,
							shown: admin,
						},
						{ type: 'heading', label: '模板' },
						{
							link: '/admin/emails',
							label: '邮件模板',
							icon: MailIcon,
						},
						{
							link: '/admin/docs',
							label: '文档模板',
							icon: BookOpenIcon,
						},
					]"
				/>
			</template>
			<NuxtPage :route="route" />
		</NormalPage>
	</div>
</template>
<script setup lang="ts">
import {
	BookOpenIcon,
	ChartIcon,
	FileSearchCornerIcon,
	IssuesIcon,
	LockIcon,
	MailIcon,
	ServerSearchIcon,
	TransferIcon,
	UserSearchIcon,
} from '@modrinth/assets'
import { NormalPage } from '@modrinth/ui'
import { isAdmin } from '@modrinth/utils'

import NavStack from '~/components/ui/NavStack.vue'

const auth = await useAuth()
const route = useNativeRoute()
const admin = computed(() => isAdmin(auth.value.user))

definePageMeta({
	middleware: ['auth', 'staff'],
})

useSeoMeta({
	robots: 'noindex',
})
</script>
