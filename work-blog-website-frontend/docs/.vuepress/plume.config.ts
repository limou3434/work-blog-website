/**
 * 主题配置
 *
 * 配置 vuepress 站点主题的一些功能
 */
import {defineThemeConfig} from 'vuepress-theme-plume'
import {navbar} from "./navbar";

export default defineThemeConfig({
    // 网站标志
    logo: './logo.svg',

    // 深色模式
    appearance: true, // 启动深色模式

    // 社交链接
    social: [
        // { icon: 'gmail', link: 'mailto:llimou3434@gmail.com' },
        // { icon: 'twitter', link: 'https://x.com/llimou3434' },
        // { icon: 'youtube', link:  'https://www.youtube.com/@3434limou' },
        // { icon: 'facebook', link: 'https://www.facebook.com/profile.php?id=61596113817727' },
        // { icon: 'instagram', link: 'https://www.instagram.com/llimou3434/' },
        // { icon: 'tik-tok', link: 'https://www.tiktok.com/@limou3434' },
        // { icon: 'pinterest', link: 'https://pinterest.com/limou3434/' },
        // { icon: 'tumblr', link: 'https://www.tumblr.com/blog/limou3434' },
        // { icon:'whatsapp', link: 'https://wa.me/8613533920080' },
        // { icon: 'telegram', link: 'https://t.me/limou3434' },
        { icon: 'github', link: 'https://github.com/limou3434' },
        // { icon: 'docker', link: 'https://hub.docker.com/repositories/limou3434' },
        // { icon: 'zhihu', link: 'https://www.zhihu.com/people/limou3434' },
        // { icon: 'xiaohongshu', link: 'https://www.xiaohongshu.com/user/profile/62b85f3b000000001902b070' },
        // { icon: 'bilibili', link: 'https://space.bilibili.com/3747587651800587'}
        // { icon: 'qq', link: '3793914506' },
        // { icon: 'weibo', link: '' },
        // { icon: 'wechat', link: 'LJP13533920080' },
        // { icon: 'dingding', link: '13533920080' },
        // { icon: 'feishu', link: '13533920080' },
    ],
    navbarSocialInclude: ['qq', 'gmail', 'github', 'docker', 'twitter', 'youtube', 'zhihu', 'xiaohongshu',], // 允许显示在导航栏的 social 社交链接

    // 开发卡片
    profile: {
        avatar: 'https://avatars.githubusercontent.com/u/113878415?s=400&u=9f10b63e033c9504615bc475581441478424e04b&v=4',
        name: 'limou3434', // 开发者名称
        description: '❀ 是本站很忙很忙的开发者 ❀', // 开发者描述
        location: '广东省广州市', // 开发者地址
        organization: '工作室', // 开发者组织
        circle: true, // 显示园框头像
        layout: 'right', // 卡片显示左侧
    },

    // 全站公告
    bulletin: {
        // id: '1',
        layout: 'top-right',
        border: true,
        lifetime: 'session',
        title: '本站公告',
    },

    // 过渡动画
    transition: {
        page: true, // 启用页面间跳转过渡动画
        postList: true, // 启用博客文章列表过渡动画
        appearance: 'circle-clip', // 启用深色模式切换过渡动画(并且可以选择多种模式)
    },

    // 版权信息
    copyright: true,

    // 页面链接
    prevPage: true, // 是否启用上一页链接
    nextPage: true, // 是否启用下一页链接

    // 创建时间
    createTime: true, // 是否显示文章创建时间

    // 显示大纲
    outline: [2, 5], // 页内大纲显示层级

    // 站点侧边
    aside: true, // 页内侧边栏， 默认显示在右侧

    // 站点页脚
    footer: {
        message: 'Make by <a target="_blank" href="https://github.com/limou3434">limou3434</a>',
        copyright: 'MIT',
    },

    // 站点导航
    navbar,
})
