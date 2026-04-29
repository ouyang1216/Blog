# apps/comment/tasks.py
from celery import shared_task
from django.core.mail import send_mail
from django.conf import settings
from apps.comment.models import Comment


@shared_task
def send_comment_notification_email(comment_id):
    """发送评论通知邮件"""
    try:
        # 获取评论
        comment = Comment.objects.get(id=comment_id)
        
        # 确定收件人
        if comment.parent:
            # 如果是回复，通知被回复的评论的作者
            recipient_email = comment.parent.user.email
            subject = f'您的评论收到了新回复'
            message = f'您好，{comment.parent.user.username}！\n\n'
            message += f'您在文章《{comment.article.title}》中的评论收到了新回复：\n\n'
            message += f'{comment.user.username} 回复：{comment.content}\n\n'
            message += f'点击查看：http://localhost:8000/article/{comment.article.id}/'
        else:
            # 如果是新评论，通知文章作者
            recipient_email = comment.article.author.email
            subject = f'您的文章收到了新评论'
            message = f'您好，{comment.article.author.username}！\n\n'
            message += f'您的文章《{comment.article.title}》收到了新评论：\n\n'
            message += f'{comment.user.username} 评论：{comment.content}\n\n'
            message += f'点击查看：http://localhost:8000/article/{comment.article.id}/'
        
        # 发送邮件
        send_mail(
            subject,
            message,
            settings.DEFAULT_FROM_EMAIL,
            [recipient_email],
            fail_silently=False,
        )
        
        return f'邮件已发送给 {recipient_email}'
    except Exception as e:
        return f'发送邮件失败：{str(e)}'
