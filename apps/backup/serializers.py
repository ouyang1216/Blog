from rest_framework import serializers
from apps.backup.models import Backup, MigrationRecord


class BackupSerializer(serializers.ModelSerializer):
    """备份序列化器"""
    class Meta:
        model = Backup
        fields = '__all__'


class MigrationRecordSerializer(serializers.ModelSerializer):
    """迁移记录序列化器"""
    class Meta:
        model = MigrationRecord
        fields = '__all__'
