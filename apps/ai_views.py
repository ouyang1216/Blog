import json
from django.http import StreamingHttpResponse
from django.conf import settings
from rest_framework.decorators import api_view, permission_classes
from rest_framework.permissions import IsAuthenticated
import requests


@api_view(['POST'])
@permission_classes([IsAuthenticated])
def ai_generate(request):
    """流式生成文章内容"""
    title = request.data.get('title', '')
    if not title:
        return StreamingHttpResponse(
            iter(['data: {"error": "标题不能为空"}\n\n']),
            content_type='text/event-stream'
        )

    api_key = getattr(settings, 'DEEPSEEK_API_KEY', '')
    if not api_key:
        return StreamingHttpResponse(
            iter(['data: {"error": "未配置 DeepSeek API Key"}\n\n']),
            content_type='text/event-stream'
        )

    prompt = f'请根据以下标题写一篇博客文章，要求内容丰富、结构清晰，包含适当的标题和段落。直接输出文章内容，不要输出标题本身。\n\n标题：{title}'

    def stream():
        try:
            resp = requests.post(
                'https://api.deepseek.com/v1/chat/completions',
                headers={
                    'Authorization': f'Bearer {api_key}',
                    'Content-Type': 'application/json',
                },
                json={
                    'model': 'deepseek-chat',
                    'messages': [{'role': 'user', 'content': prompt}],
                    'stream': True,
                },
                timeout=60,
                stream=True,
            )
            resp.raise_for_status()

            for line in resp.iter_lines():
                if not line:
                    continue
                line = line.decode('utf-8')
                if not line.startswith('data: '):
                    continue
                data = line[6:]
                if data.strip() == '[DONE]':
                    yield 'data: [DONE]\n\n'
                    break
                try:
                    chunk = json.loads(data)
                    delta = chunk['choices'][0].get('delta', {})
                    content = delta.get('content', '')
                    if content:
                        yield f'data: {json.dumps({"content": content})}\n\n'
                except (json.JSONDecodeError, KeyError, IndexError):
                    continue
        except Exception as e:
            yield f'data: {json.dumps({"error": str(e)})}\n\n'

    response = StreamingHttpResponse(stream(), content_type='text/event-stream')
    response['Cache-Control'] = 'no-cache'
    response['X-Accel-Buffering'] = 'no'
    return response
