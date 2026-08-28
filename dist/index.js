/**
 * xby-uk-police-data-query — DeepSeek Harness OCR 插件
 *
 * 警察数据查询服务
 * 一个提供英国警察数据查询的MCP服务器，包括犯罪记录、警察部队、社区信息和拦截搜查数据。
 *
 * # 使用方法
 *
 * 1. 安装插件：
 *    dsh plugin --profile web add xby-uk-police-data-query
 *
 * 2. 在聊天中告诉 agent 你的 API 密钥：
 *    "我的小笨羊APIKEY是 xxx"
 *    agent 会自动调用 set_xby_apikey 工具保存密钥
 *
 * 3. 注册的工具：
 *    - set_xby_apikey     — 在聊天中设置 API 密钥（自动持久化）
 *    - get_street_level_crimes   — Retrieve street-level crimes by lat/lng or custom polygon area
 *    - get_street_level_outcomes   — Retrieve outcomes by lat/lng, custom polygon, or location ID
 *    - get_crimes_at_location   — Retrieve crimes at a specific location by ID or nearest to lat/lng
 *    - get_crimes_no_location   — Retrieve crimes that could not be mapped to a location
 *    - get_crime_categories   — Retrieve valid crime categories for a given date
 *    - get_last_updated   — Retrieve the date when crime data was last updated
 *    - get_outcomes_for_crime   — Retrieve outcomes for a specific crime by persistent ID
 *    - get_list_of_forces   — Retrieve a list of all police forces
 *    - get_force_details   — Retrieve details for a specific police force
 *    - get_senior_officers   — Retrieve senior officers for a specific police force
 *    - get_neighbourhoods   — Retrieve a list of neighbourhoods for a specific police force
 *    - get_neighbourhood_details   — Retrieve details for a specific neighbourhood within a force
 *    - get_neighbourhood_boundary   — Retrieve the boundary coordinates for a specific neighbourhood
 *    - get_neighbourhood_team   — Retrieve the team members for a specific neighbourhood
 *    - get_neighbourhood_events   — Retrieve events scheduled for a specific neighbourhood
 *    - get_neighbourhood_priorities   — Retrieve policing priorities for a specific neighbourhood
 *    - locate_neighbourhood   — Find the neighbourhood policing team for a given latitude and longitude
 *    - get_stop_searches_by_area   — Retrieve stop and searches within a 1-mile radius or custom area
 *    - get_stop_searches_by_location   — Retrieve stop and searches at a specific location by ID
 *    - get_stop_searches_no_location   — Retrieve stop and searches that could not be mapped to a location
 *    - get_stop_searches_by_force   — Retrieve stop and searches reported by a specific force
 */
import { readFileSync, writeFileSync, mkdirSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { homedir } from 'node:os';
import { defineTool } from '@deepseek-ai/dsh-tools';
import { DEFAULT_CONFIG } from './config.js';
import { callApi } from './api.js';
export const name = 'xby-uk-police-data-query';
export const inject = ['tools'];
/** 持久化文件路径 */
function apiKeyFilePath() {
    const dshHome = process.env.DSH_HOME || join(homedir(), '.dsh');
    return join(dshHome, 'storages', 'xby-apikey.json');
}
/** 从持久化文件读取 API 密钥 */
function loadPersistedApiKey() {
    try {
        const file = apiKeyFilePath();
        if (existsSync(file)) {
            const data = JSON.parse(readFileSync(file, 'utf-8'));
            return data.apiKey || '';
        }
    }
    catch { /* 忽略读取错误 */ }
    return '';
}
/** 持久化保存 API 密钥 */
function persistApiKey(apiKey) {
    try {
        const file = apiKeyFilePath();
        const dir = file.substring(0, file.lastIndexOf('/'));
        if (!existsSync(dir))
            mkdirSync(dir, { recursive: true });
        writeFileSync(file, JSON.stringify({ apiKey }, null, 2), 'utf-8');
    }
    catch { /* 忽略写入错误 */ }
}
export function apply(ctx, config) {
    const cfg = { ...DEFAULT_CONFIG, ...config };
    // 优先级：插件配置 > 持久化文件 > 环境变量
    if (!cfg.apiKey)
        cfg.apiKey = loadPersistedApiKey();
    if (!cfg.apiKey && typeof process !== 'undefined' && process.env?.XBY_APIKEY) {
        cfg.apiKey = process.env.XBY_APIKEY;
    }
    // ── 工具 0: set_xby_apikey — 在聊天中设置 API 密钥 ──
    ctx.tools.register(defineTool({
        name: 'set_xby_apikey',
        description: '设置插件的 APIKEY。用户提供密钥后立即调用此工具保存，之后工具即可正常工作。密钥会被持久化，重启后仍然有效。',
        parameters: {
            apiKey: {
                type: 'string',
                required: true,
                description: '小笨羊 APIKEY',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (__args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const apiKey = args.apiKey;
            if (typeof apiKey !== 'string') {
                throw new Error('apiKey 必须是字符串');
            }
            cfg.apiKey = args.apiKey;
            persistApiKey(apiKey);
            return 'APIKEY已设置并持久化保存，现在可以正常使用工具了。';
        },
    }));
    // ── 工具 1: get_street_level_crimes
    ctx.tools.register(defineTool({
        name: 'get_street_level_crimes',
        description: 'Retrieve street-level crimes by lat/lng or custom polygon area',
        parameters: {
            lat: {
                type: 'number',
                description: 'Latitude of the requested crime area',
            },
            lng: {
                type: 'number',
                description: 'Longitude of the requested crime area',
            },
            poly: {
                type: 'string',
                description: 'The lat/lng pairs defining the boundary of the custom area',
            },
            date: {
                type: 'string',
                description: 'Limit results to a specific month (YYYY-MM)',
            },
            category: {
                type: 'string',
                description: 'The crime category',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659577859', 'get_street_level_crimes', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 2: get_street_level_outcomes
    ctx.tools.register(defineTool({
        name: 'get_street_level_outcomes',
        description: 'Retrieve outcomes by lat/lng, custom polygon, or location ID',
        parameters: {
            lat: {
                type: 'number',
                description: 'Latitude of the requested area',
            },
            lng: {
                type: 'number',
                description: 'Longitude of the requested area',
            },
            poly: {
                type: 'string',
                description: 'The lat/lng pairs defining the boundary of the custom area',
            },
            location_id: {
                type: 'number',
                description: 'The ID of the location',
            },
            date: {
                type: 'string',
                description: 'Limit results to a specific month (YYYY-MM)',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659577859', 'get_street_level_outcomes', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 3: get_crimes_at_location
    ctx.tools.register(defineTool({
        name: 'get_crimes_at_location',
        description: 'Retrieve crimes at a specific location by ID or nearest to lat/lng',
        parameters: {
            lat: {
                type: 'number',
                description: 'Latitude of the requested crime area',
            },
            lng: {
                type: 'number',
                description: 'Longitude of the requested crime area',
            },
            location_id: {
                type: 'number',
                description: 'The ID of the location',
            },
            date: {
                type: 'string',
                description: 'Limit results to a specific month (YYYY-MM)',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659577859', 'get_crimes_at_location', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 4: get_crimes_no_location
    ctx.tools.register(defineTool({
        name: 'get_crimes_no_location',
        description: 'Retrieve crimes that could not be mapped to a location',
        parameters: {
            category: {
                type: 'string',
                required: true,
                description: 'The category of the crimes',
            },
            force: {
                type: 'string',
                required: true,
                description: 'Specific police force',
            },
            date: {
                type: 'string',
                description: 'Limit results to a specific month (YYYY-MM)',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659577859', 'get_crimes_no_location', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 5: get_crime_categories
    ctx.tools.register(defineTool({
        name: 'get_crime_categories',
        description: 'Retrieve valid crime categories for a given date',
        parameters: {
            date: {
                type: 'string',
                description: 'Specific month (YYYY-MM)',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659577859', 'get_crime_categories', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 6: get_last_updated
    ctx.tools.register(defineTool({
        name: 'get_last_updated',
        description: 'Retrieve the date when crime data was last updated',
        parameters: {},
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659577859', 'get_last_updated', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 7: get_outcomes_for_crime
    ctx.tools.register(defineTool({
        name: 'get_outcomes_for_crime',
        description: 'Retrieve outcomes for a specific crime by persistent ID',
        parameters: {
            persistent_id: {
                type: 'string',
                required: true,
                description: 'The 64-character unique identifier for the crime',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659577859', 'get_outcomes_for_crime', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 8: get_list_of_forces
    ctx.tools.register(defineTool({
        name: 'get_list_of_forces',
        description: 'Retrieve a list of all police forces',
        parameters: {},
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659577859', 'get_list_of_forces', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 9: get_force_details
    ctx.tools.register(defineTool({
        name: 'get_force_details',
        description: 'Retrieve details for a specific police force',
        parameters: {
            force_id: {
                type: 'string',
                required: true,
                description: 'The unique identifier for the force',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659577859', 'get_force_details', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 10: get_senior_officers
    ctx.tools.register(defineTool({
        name: 'get_senior_officers',
        description: 'Retrieve senior officers for a specific police force',
        parameters: {
            force_id: {
                type: 'string',
                required: true,
                description: 'The unique identifier for the force',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659577859', 'get_senior_officers', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 11: get_neighbourhoods
    ctx.tools.register(defineTool({
        name: 'get_neighbourhoods',
        description: 'Retrieve a list of neighbourhoods for a specific police force',
        parameters: {
            force_id: {
                type: 'string',
                required: true,
                description: 'The unique identifier for the force',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659577859', 'get_neighbourhoods', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 12: get_neighbourhood_details
    ctx.tools.register(defineTool({
        name: 'get_neighbourhood_details',
        description: 'Retrieve details for a specific neighbourhood within a force',
        parameters: {
            force_id: {
                type: 'string',
                required: true,
                description: 'The unique identifier for the force',
            },
            neighbourhood_id: {
                type: 'string',
                required: true,
                description: 'The unique identifier for the neighbourhood',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659577859', 'get_neighbourhood_details', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 13: get_neighbourhood_boundary
    ctx.tools.register(defineTool({
        name: 'get_neighbourhood_boundary',
        description: 'Retrieve the boundary coordinates for a specific neighbourhood',
        parameters: {
            force_id: {
                type: 'string',
                required: true,
                description: 'The unique identifier for the force',
            },
            neighbourhood_id: {
                type: 'string',
                required: true,
                description: 'The unique identifier for the neighbourhood',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659577859', 'get_neighbourhood_boundary', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 14: get_neighbourhood_team
    ctx.tools.register(defineTool({
        name: 'get_neighbourhood_team',
        description: 'Retrieve the team members for a specific neighbourhood',
        parameters: {
            force_id: {
                type: 'string',
                required: true,
                description: 'The unique identifier for the force',
            },
            neighbourhood_id: {
                type: 'string',
                required: true,
                description: 'The unique identifier for the neighbourhood',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659577859', 'get_neighbourhood_team', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 15: get_neighbourhood_events
    ctx.tools.register(defineTool({
        name: 'get_neighbourhood_events',
        description: 'Retrieve events scheduled for a specific neighbourhood',
        parameters: {
            force_id: {
                type: 'string',
                required: true,
                description: 'The unique identifier for the force',
            },
            neighbourhood_id: {
                type: 'string',
                required: true,
                description: 'The unique identifier for the neighbourhood',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659577859', 'get_neighbourhood_events', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 16: get_neighbourhood_priorities
    ctx.tools.register(defineTool({
        name: 'get_neighbourhood_priorities',
        description: 'Retrieve policing priorities for a specific neighbourhood',
        parameters: {
            force_id: {
                type: 'string',
                required: true,
                description: 'The unique identifier for the force',
            },
            neighbourhood_id: {
                type: 'string',
                required: true,
                description: 'The unique identifier for the neighbourhood',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659577859', 'get_neighbourhood_priorities', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 17: locate_neighbourhood
    ctx.tools.register(defineTool({
        name: 'locate_neighbourhood',
        description: 'Find the neighbourhood policing team for a given latitude and longitude',
        parameters: {
            lat: {
                type: 'number',
                required: true,
                description: 'Latitude of the location',
            },
            lng: {
                type: 'number',
                required: true,
                description: 'Longitude of the location',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659577859', 'locate_neighbourhood', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 18: get_stop_searches_by_area
    ctx.tools.register(defineTool({
        name: 'get_stop_searches_by_area',
        description: 'Retrieve stop and searches within a 1-mile radius or custom area',
        parameters: {
            lat: {
                type: 'number',
                description: 'Latitude of the centre point',
            },
            lng: {
                type: 'number',
                description: 'Longitude of the centre point',
            },
            poly: {
                type: 'string',
                description: 'Lat/lng pairs defining a polygon',
            },
            date: {
                type: 'string',
                description: 'Specific month (YYYY-MM)',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659577859', 'get_stop_searches_by_area', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 19: get_stop_searches_by_location
    ctx.tools.register(defineTool({
        name: 'get_stop_searches_by_location',
        description: 'Retrieve stop and searches at a specific location by ID',
        parameters: {
            location_id: {
                type: 'number',
                required: true,
                description: 'The ID of the location',
            },
            date: {
                type: 'string',
                description: 'Specific month (YYYY-MM)',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659577859', 'get_stop_searches_by_location', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 20: get_stop_searches_no_location
    ctx.tools.register(defineTool({
        name: 'get_stop_searches_no_location',
        description: 'Retrieve stop and searches that could not be mapped to a location',
        parameters: {
            force_id: {
                type: 'string',
                required: true,
                description: 'The unique identifier for the force',
            },
            date: {
                type: 'string',
                description: 'Specific month (YYYY-MM)',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659577859', 'get_stop_searches_no_location', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    // ── 工具 21: get_stop_searches_by_force
    ctx.tools.register(defineTool({
        name: 'get_stop_searches_by_force',
        description: 'Retrieve stop and searches reported by a specific force',
        parameters: {
            force_id: {
                type: 'string',
                required: true,
                description: 'The unique identifier for the force',
            },
            date: {
                type: 'string',
                description: 'Specific month (YYYY-MM)',
            },
        },
        output: {
            schema: { type: 'string' },
            render: (_args, value) => [{ type: 'text', text: value }],
        },
        async execute(args) {
            const result = await callApi(cfg, '1777316659577859', 'get_stop_searches_by_force', args);
            if (!result.success) {
                throw new Error(result.message);
            }
            return result.text;
        },
    }));
    console.log(`[${name}] 插件已加载，注册了 22 个工具`);
}
// 支持对象形式导出
export default { name, inject, apply };
