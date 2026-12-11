<template>
	<div class="markdown-body">
		<h1>创作者激励计划说明</h1>
		<p><em>最后修改日期：2025 年 2 月 20 日</em></p>
		<p>
			本页面旨在说明 Moningm 激励计划的运作方式，提升计划透明度。如有疑问，欢迎加入我们的 Discord 社区或发送邮件至
			<a href="mailto:support@modrinth.com">support@modrinth.com</a>。
		</p>
		<p>
			本文仅供参考，不构成法律协议。Moningm 不对本文所含信息的准确性、完整性或可靠性作出任何陈述或保证。
		</p>
		<h2>激励分配方式</h2>
		<p>
			我们通过广告网络
			<a href="https://adrinth.com">Adrinth</a>（由
			<a href="https://aditude.io">Aditude</a>提供支持）收取网站和应用上的广告收入，随后将广告收入分配给创作者。
		</p>
		<p>
			整个网站和应用的广告收入中，75% 分配给创作者，25% 归 Moningm。
		</p>
		<p>
			创作者可分配的收入根据项目获得的页面浏览量和应用内下载量计算（用户个人资料不纳入计算）。每次页面浏览和应用内下载均计为“积分”，之后按每位作者每天获得的积分分配收入。
		</p>
		<p>例如，以下为一个假设场景（所有数字均为虚构）：</p>
		<ul>
			<li>网站某一天的收入为 100 美元。</li>
			<li>用户 A 拥有以下项目：NoobCraft 和 Minesweeper。</li>
			<li>NoobCraft 获得 10 次页面浏览和 30 次应用内下载（共 40 积分）。</li>
			<li>Minesweeper 获得 100 次页面浏览和 10 次应用内下载（共 110 积分）。</li>
			<li>
				用户 B 和 C 共同拥有 Bloxcraft 和 Craftnite 两个项目，收益按 40/60 分配。
			</li>
			<li>Bloxcraft 获得 50 次页面浏览和 20 次应用内下载（共 70 积分）。</li>
			<li>Craftnite 获得 10 次页面浏览和 0 次应用内下载（共 10 积分）。</li>
		</ul>
		<p>在此场景中，每位创作者和 Moningm 的收入如下：</p>
		<ul>
			<li>Moningm：25 美元（网站当日 100 美元收入的 25%）。</li>
			<li>User A: $48.91 ($75 * (10 + 30 + 100 + 10)/230)</li>
			<li>用户 B：10.43 美元（0.4 * 75 美元 * (50 + 20 + 10 + 0)/230）。</li>
			<li>用户 C：15.65 美元（0.6 * 75 美元 * (50 + 20 + 10 + 0)/230）。</li>
			<li>注：230 为上文所有页面浏览量和应用内下载量之和。</li>
		</ul>
		<p>
			当真实浏览器访问项目页面时，计为一次页面浏览；当已登录启动器的用户下载项目时，计为一次应用内下载。作为整合包的一部分下载项目，与单独下载项目的计数方式相同。Moningm 可自行决定识别并移除各类别中的作弊下载量和页面浏览量。若发现用户通过作弊刷量，该用户将被永久禁止使用 Moningm 服务。
		</p>
		<p>
			你可以在
			<a href="https://moningm.com/dashboard/analytics">数据分析控制面板</a>中查看页面浏览量和项目下载量。
		</p>
		<h2>常见问题</h2>
		<p>
			本节回答有关创作者变现计划的一些常见问题。如有其他问题，欢迎加入我们的 Discord 社区或联系支持团队。
		</p>
		<h3>必须加入变现计划才能获得收入吗？</h3>
		<p>
			不需要。所有向 Moningm 上传项目的创作者都会自动按照上述算法获得收入。不过，如需从账户提取资金，你必须填写付款信息并加入计划。
		</p>
		<h3>我可以通过哪些方式提取账户资金？是否收取费用？</h3>
		<p>
			目前，你可以通过 PayPal 或 Venmo 提取 Moningm 账户资金，也可以选择礼品卡。我们正在探索更多提现方式。提现可能会产生费用，详情请查看控制面板中的收入页面。
		</p>
		<h3 id="pending">控制面板中的“待结算”收入是什么意思？</h3>
		<p>
			Moningm 按净 60 天账期从广告服务商处收取广告收入，因此并非所有收入都能立即提现。我们会在收到广告服务商款项后向创作者付款；通常该款项在每月最后一天后的 60 天到账。
		</p>

		<p>
			你可以使用此计算器估算特定日期赚取的收入何时可以提现。请注意，计算器中的日期均按 UTC 00:00 计算。
		</p>

		<table>
			<thead>
				<tr>
					<th>时间节点</th>
					<th>日期</th>
				</tr>
			</thead>
			<tbody>
				<tr>
					<td>收入赚取日期</td>
					<td>
						<DatePicker
							id="revenue-date-picker"
							v-model="rawSelectedDate"
							show-today
							position="above"
						/>
						<noscript
							>（日期选择器需要启用 JavaScript，例如：2024-07-15）
						</noscript>
					</td>
				</tr>
				<tr>
					<td>当月最后一天</td>
					<td>{{ formatDate(endOfMonthDate.toDate()) }}</td>
				</tr>
				<tr>
					<td>按净 60 天账期计算</td>
					<td>+ 60 天</td>
				</tr>
				<tr class="final-result">
					<td>可提现日期</td>
					<td>{{ formatDate(withdrawalDate.toDate()) }}</td>
				</tr>
			</tbody>
		</table>

		<h3>如何了解 Moningm 的收入分配是否透明？</h3>
		<p>
			我们致力于尽可能公开创作者收入的计算方式。我们的代码均为开源，其中包括
			<a href="https://github.com/lingke-net/moningm-code/blob/main/apps/labrinth/src/queue/payouts">
				收入分配系统</a
			>。我们还提供
			<a href="https://api.modrinth.com/v3/payout/platform_revenue">API 接口</a>，可查询网站每日广告收入的准确金额。截至目前，Moningm 创作者累计获得广告收入
			<strong>{{ formatMoney(platformRevenue) }}</strong>。
		</p>
		<table>
			<thead>
				<tr>
					<th>日期</th>
					<th>收入</th>
					<th>创作者收入（75%）</th>
					<th>Moningm 分成（25%）</th>
				</tr>
			</thead>
			<tbody>
				<tr v-for="item in platformRevenueData" :key="item.time">
					<td>{{ formatDate(dayjs.unix(item.time).toDate()) }}</td>
					<td>{{ formatMoney(Number(item.revenue) + Number(item.creator_revenue)) }}</td>
					<td>{{ formatMoney(Number(item.creator_revenue)) }}</td>
					<td>{{ formatMoney(Number(item.revenue)) }}</td>
				</tr>
			</tbody>
		</table>
		<small
			>如需查询整个数据集过去 5 天的 Moningm 广告总收入，请使用上述
			<a href="https://api.modrinth.com/v3/payout/platform_revenue">API 接口</a>。</small
		>
	</div>
</template>

<script lang="ts" setup>
import { DatePicker, injectModrinthClient, useFormatDateTime, useFormatMoney } from '@modrinth/ui'
import { useQuery } from '@tanstack/vue-query'
import dayjs from 'dayjs'
import { computed, ref } from 'vue'

const client = injectModrinthClient()
const formatMoney = useFormatMoney()
const formatDate = useFormatDateTime({
	month: 'long',
	day: 'numeric',
	year: 'numeric',
})

const description =
	'Moningm 创作者激励计划的分配规则、收入计算示例和常见问题。'

useSeoMeta({
	title: '创作者激励计划说明 - Moningm',
	description,
	ogTitle: '创作者激励计划说明',
	ogDescription: description,
})

const rawSelectedDate = ref(dayjs().format('YYYY-MM-DD'))
const selectedDate = computed(() => dayjs(rawSelectedDate.value))
const endOfMonthDate = computed(() => selectedDate.value.endOf('month'))
const withdrawalDate = computed(() => endOfMonthDate.value.add(60, 'days'))

const { data: transparencyInformation } = useQuery({
	queryKey: ['payout', 'platform_revenue'],
	queryFn: () => client.labrinth.payouts_v3.getPlatformRevenue(),
})

const platformRevenue = computed(() => Number((transparencyInformation.value as any)?.all_time))
const platformRevenueData = computed(
	() => (transparencyInformation.value as any)?.data?.slice(0, 5) ?? [],
)
</script>
