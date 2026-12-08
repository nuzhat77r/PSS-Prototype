# Generates src/api/schema.ts from the Pricing API OpenAPI.
# Usage: curl -s http://127.0.0.1:8081/api/v1/openapi.json -o openapi.json && python scripts/gen_schema.py openapi.json src/api/schema.ts
import json,sys,re
d=json.load(open(sys.argv[1],encoding='utf-8'))
S=d['components']['schemas']
def name(n): return re.sub(r'[^A-Za-z0-9]','',n)
def t(s):
    if '$ref' in s: return name(s['$ref'].split('/')[-1])
    if 'anyOf' in s:
        parts=[t(x) for x in s['anyOf']]
        return ' | '.join(dict.fromkeys(parts))
    if 'enum' in s: return ' | '.join(json.dumps(x) for x in s['enum'])
    if 'const' in s: return json.dumps(s['const'])
    ty=s.get('type')
    if ty=='array': 
        it=t(s.get('items',{}))
        return f'({it})[]' if '|' in it else f'{it}[]'
    if ty in('integer','number'): return 'number'
    if ty=='string': return 'string'
    if ty=='boolean': return 'boolean'
    if ty=='null': return 'null'
    if ty=='object':
        ap=s.get('additionalProperties')
        if isinstance(ap,dict) and ap: return f'Record<string, {t(ap)}>'
        return 'Record<string, unknown>'
    return 'unknown'
out=['// Generated from the Pricing API OpenAPI (GET /api/v1/openapi.json). Do not edit by hand.','']
for n,s in S.items():
    if n in('HTTPValidationError','ValidationError'): continue
    if 'properties' not in s:
        out.append(f'export type {name(n)} = {t(s)}'); continue
    req=set(s.get('required',[]))
    out.append(f'export interface {name(n)} {{')
    for k,v in s['properties'].items():
        opt='' if (k in req or (n.endswith('In') and 'default' in v)) else '?'
        desc=v.get('description')
        if desc: out.append(f'  /** {desc} */')
        out.append(f'  {k}{opt}: {t(v)}')
    out.append('}')
    out.append('')
open(sys.argv[2],'w',encoding='utf-8').write('\n'.join(out))
