from django.shortcuts import render, redirect
from django.contrib.auth import authenticate, login
from django.contrib.auth.decorators import login_required
from django.http import JsonResponse
from datetime import datetime

# 尝试导入模型，失败时优雅降级
try:
    from apps.user.models import User
    from apps.article.models import Article
    MODELS_AVAILABLE = True
except Exception:
    MODELS_AVAILABLE = False

# Create your views here.
def home(request):
    # 从数据库中获取文章列表
    articles = Article.objects.filter(is_published=True).order_by('-published_at')
    # 从数据库中获取分类列表
    from apps.article.models import Category
    categories = Category.objects.all()
    # 为每个分类添加文章计数
    for category in categories:
        category.article_count = Article.objects.filter(is_published=True, category=category).count()
        # 添加默认图标
        if not hasattr(category, 'icon') or not category.icon:
            category.icon = 'folder'
    return render(request, 'frontend/home.html', {'articles': articles, 'categories': categories})

def login_view(request):
    error_message = None
    if request.method == 'POST':
        username = request.POST.get('username')
        password = request.POST.get('password')
        user = authenticate(request, username=username, password=password)
        if user is not None:
            login(request, user)
            # 检查是否是管理员
            if user.is_staff:
                return redirect('/admin/')
            else:
                return redirect('/')
        else:
            error_message = '用户名或密码错误'
    return render(request, 'frontend/login.html', {'error_message': error_message})

def register(request):
    error_message = None
    success_message = None
    if request.method == 'POST':
        username = request.POST.get('username')
        email = request.POST.get('email')
        password = request.POST.get('password')
        confirm_password = request.POST.get('confirm_password')
        
        # 验证用户名
        if len(username) < 3:
            error_message = '用户名长度至少为3个字符'
        elif len(username) > 20:
            error_message = '用户名长度不能超过20个字符'
        elif not username.isalnum():
            error_message = '用户名只能包含字母和数字'
        elif User.objects.filter(username=username).exists():
            error_message = '用户名已存在'
        
        # 验证邮箱
        elif not '@' in email or not '.' in email:
            error_message = '请输入有效的邮箱地址'
        elif User.objects.filter(email=email).exists():
            error_message = '邮箱已被注册'
        
        # 验证密码
        elif len(password) < 6:
            error_message = '密码长度至少为6个字符'
        elif password != confirm_password:
            error_message = '两次输入的密码不一致'
        
        else:
            # 创建新用户
            user = User.objects.create_user(username=username, email=email, password=password)
            user.save()
            # 自动登录新用户
            login(request, user)
            success_message = '注册成功！欢迎加入我们的社区'
            return redirect('/')
    return render(request, 'frontend/register.html', {'error_message': error_message, 'success_message': success_message})

@login_required
def article_detail(request, article_id):
    try:
        # 从数据库中获取文章详情
        article = Article.objects.get(id=article_id)
        # 增加浏览量
        article.views += 1
        article.save()
        # 获取文章评论
        comments = article.comments.all()
        
        # 检查用户是否已经点赞和收藏
        from apps.article.models import ArticleLike, ArticleCollection
        liked = ArticleLike.objects.filter(user=request.user, article=article).exists()
        collected = ArticleCollection.objects.filter(user=request.user, article=article).exists()
        
        return render(request, 'frontend/article_detail.html', {'article': article, 'comments': comments, 'liked': liked, 'collected': collected})
    except Exception as e:
        # 发生错误时，返回错误页面
        error_message = f'文章不存在或已被删除: {str(e)}'
        # 打印错误信息到控制台，便于调试
        import sys
        print(f"Error in article_detail: {error_message}", file=sys.stderr)
        return render(request, 'frontend/error.html', {'error_message': error_message})

def search(request):
    # 从数据库中搜索文章
    query = request.GET.get('q', '')
    # 扩展搜索范围，包括标题、内容和标签
    from django.db.models import Q
    from apps.article.models import Tag
    
    # 基础搜索：标题和内容
    articles = Article.objects.filter(
        Q(is_published=True) & (Q(title__icontains=query) | Q(content__icontains=query))
    )
    
    # 搜索标签
    if query:
        tags = Tag.objects.filter(name__icontains=query)
        if tags.exists():
            articles = articles | Article.objects.filter(
                Q(is_published=True) & Q(tags__in=tags)
            )
    
    # 去重并排序
    articles = articles.distinct().order_by('-published_at')
    
    # 添加分页
    from django.core.paginator import Paginator
    paginator = Paginator(articles, 10)  # 每页10篇文章
    page = request.GET.get('page', 1)
    articles_page = paginator.get_page(page)
    
    return render(request, 'frontend/search.html', {
        'query': query,
        'articles': articles_page,
        'paginator': paginator,
        'page': page
    })

def user_profile(request):
    # 检查用户是否登录
    if not request.user.is_authenticated:
        # 未登录用户重定向到登录页面
        return redirect('/frontend/login/')
    
    # 获取当前用户
    user = request.user
    
    # 处理头像上传
    if request.method == 'POST' and 'avatar' in request.FILES:
        user.avatar = request.FILES['avatar']
        user.save()
        return redirect('/frontend/profile/')
    
    # 获取用户的文章
    user_articles = Article.objects.filter(author=user, is_published=True).order_by('-published_at')
    # 获取用户的评论
    from apps.comment.models import Comment
    user_comments = Comment.objects.filter(user=user).order_by('-created_at')
    # 获取用户的收藏
    from apps.article.models import ArticleCollection
    user_collections = ArticleCollection.objects.filter(user=user).order_by('-created_at')
    # 获取用户的点赞
    from apps.article.models import ArticleLike
    user_likes = ArticleLike.objects.filter(user=user).order_by('-created_at')
    return render(request, 'frontend/user_profile.html', {'user': user, 'user_articles': user_articles, 'user_comments': user_comments, 'user_collections': user_collections, 'user_likes': user_likes})

def categories(request):
    # 从数据库中获取分类列表
    from apps.article.models import Category
    categories = Category.objects.all()
    return render(request, 'frontend/categories.html', {'categories': categories})

def popular(request):
    # 从数据库中获取热门文章
    articles = Article.objects.filter(is_published=True).order_by('-views')[:10]
    return render(request, 'frontend/popular.html', {'articles': articles})

def category_detail(request, category_slug):
    # 从数据库中获取分类详情和该分类下的文章
    from apps.article.models import Category
    category = Category.objects.get(slug=category_slug)
    articles = Article.objects.filter(is_published=True, category=category).order_by('-published_at')
    return render(request, 'frontend/category_detail.html', {'category': category, 'articles': articles})

def logout_view(request):
    # 退出登录
    from django.contrib.auth import logout
    logout(request)
    return redirect('/')

def test_view(request):
    # 测试视图
    return redirect('/')

@login_required
def like_article(request, article_id):
    # 点赞/取消点赞文章
    article = Article.objects.get(id=article_id)
    # 检查用户是否已经点赞
    from apps.article.models import ArticleLike
    like_exists = ArticleLike.objects.filter(user=request.user, article=article).exists()
    
    if like_exists:
        # 取消点赞
        ArticleLike.objects.filter(user=request.user, article=article).delete()
        article.likes = max(0, article.likes - 1)
        article.save()
        return JsonResponse({'status': 'success', 'likes': article.likes, 'liked': False})
    else:
        # 添加点赞
        ArticleLike.objects.create(user=request.user, article=article)
        article.likes += 1
        article.save()
        return JsonResponse({'status': 'success', 'likes': article.likes, 'liked': True})

@login_required
def add_comment(request, article_id):
    # 添加评论
    if request.method == 'POST':
        content = request.POST.get('comment')
        if content:
            article = Article.objects.get(id=article_id)
            from apps.comment.models import Comment
            comment = Comment.objects.create(
                content=content,
                user=request.user,
                article=article
            )
    return redirect(f'/frontend/article/{article_id}')

@login_required
def collect_article(request, article_id):
    # 收藏/取消收藏文章
    article = Article.objects.get(id=article_id)
    from apps.article.models import ArticleCollection
    # 检查是否已经收藏
    collection_exists = ArticleCollection.objects.filter(user=request.user, article=article).exists()
    
    if collection_exists:
        # 取消收藏
        ArticleCollection.objects.filter(user=request.user, article=article).delete()
        return JsonResponse({'status': 'success', 'collected': False})
    else:
        # 添加收藏
        ArticleCollection.objects.create(
            user=request.user,
            article=article
        )
        return JsonResponse({'status': 'success', 'collected': True})

@login_required
def delete_comment(request, comment_id):
    # 删除评论
    from apps.comment.models import Comment
    comment = Comment.objects.get(id=comment_id)
    
    # 检查是否是评论作者
    if comment.user != request.user:
        return JsonResponse({'status': 'error', 'message': '你没有权限删除这条评论'})
    
    # 保存文章ID用于重定向
    article_id = comment.article.id
    
    # 删除评论
    comment.delete()
    
    return redirect(f'/frontend/article/{article_id}')

@login_required
def create_article(request):
    # 发布文章
    error_message = None
    success_message = None
    
    # 获取所有分类
    from apps.article.models import Category
    categories = Category.objects.all()
    
    if request.method == 'POST':
        title = request.POST.get('title')
        content = request.POST.get('content')
        category_id = request.POST.get('category')
        is_published = request.POST.get('is_published') == 'on'
        
        # 验证表单数据
        if not title:
            error_message = '标题不能为空'
        elif not content:
            error_message = '内容不能为空'
        elif not category_id:
            error_message = '请选择分类'
        else:
            # 生成唯一的slug
            from django.utils.text import slugify
            import time
            base_slug = slugify(title)
            slug = base_slug
            counter = 1
            while Article.objects.filter(slug=slug).exists():
                slug = f'{base_slug}-{counter}'
                counter += 1
            
            # 创建文章
            article = Article.objects.create(
                title=title,
                slug=slug,
                content=content,
                author=request.user,
                category=Category.objects.get(id=category_id),
                is_published=is_published,
                published_at=datetime.now() if is_published else None
            )
            
            # 处理封面图上传
            if 'cover' in request.FILES:
                article.cover = request.FILES['cover']
                article.save()
            success_message = '文章发布成功！'
            return redirect(f'/frontend/article/{article.id}')
    
    return render(request, 'frontend/create_article.html', {
        'categories': categories,
        'error_message': error_message,
        'success_message': success_message
    })


@login_required
def edit_article(request, article_id):
    # 编辑文章
    error_message = None
    success_message = None
    
    # 获取文章
    article = Article.objects.get(id=article_id)
    
    # 检查是否是文章作者
    if article.author != request.user:
        error_message = '你没有权限编辑这篇文章'
        return render(request, 'frontend/article_detail.html', {'article': article, 'error_message': error_message})
    
    # 获取所有分类
    from apps.article.models import Category
    categories = Category.objects.all()
    
    if request.method == 'POST':
        title = request.POST.get('title')
        content = request.POST.get('content')
        category_id = request.POST.get('category')
        is_published = request.POST.get('is_published') == 'on'
        
        # 验证表单数据
        if not title:
            error_message = '标题不能为空'
        elif not content:
            error_message = '内容不能为空'
        elif not category_id:
            error_message = '请选择分类'
        else:
            # 更新文章
            article.title = title
            article.content = content
            article.category = Category.objects.get(id=category_id)
            article.is_published = is_published
            if is_published and not article.published_at:
                article.published_at = datetime.now()
            # 处理封面图上传
            if 'cover' in request.FILES:
                article.cover = request.FILES['cover']
            article.save()
            success_message = '文章更新成功！'
            return redirect(f'/frontend/article/{article.id}')
    
    return render(request, 'frontend/edit_article.html', {
        'article': article,
        'categories': categories,
        'error_message': error_message,
        'success_message': success_message
    })


@login_required
def delete_article(request, article_id):
    # 删除文章
    try:
        # 获取文章
        article = Article.objects.get(id=article_id)
        
        # 检查是否是文章作者
        if article.author != request.user:
            return JsonResponse({'status': 'error', 'message': '你没有权限删除这篇文章'})
        
        # 删除文章
        article.delete()
        
        # 记录删除日志
        from apps.system.models import SystemLog
        SystemLog.objects.create(
            user=request.user,
            action='delete',
            resource='article',
            resource_id=str(article_id),
            ip_address=request.META.get('REMOTE_ADDR'),
            user_agent=request.META.get('HTTP_USER_AGENT'),
            details=f'用户 {request.user.username} 删除了文章 {article.title}'
        )
        
        return JsonResponse({'status': 'success', 'message': '文章删除成功'})
    except Exception as e:
        return JsonResponse({'status': 'error', 'message': f'删除文章失败: {str(e)}'})

