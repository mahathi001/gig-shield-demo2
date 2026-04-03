from rest_framework import generics, permissions, status
from rest_framework.response import Response
from rest_framework.views import APIView
from rest_framework_simplejwt.views import TokenObtainPairView

from workers.models import User, WorkerProfile
from workers.serializers import RegisterSerializer, UserSerializer


class RegisterView(generics.CreateAPIView):
    queryset = User.objects.all()
    permission_classes = (permissions.AllowAny,)
    serializer_class = RegisterSerializer


class ProfileView(generics.RetrieveUpdateAPIView):
    serializer_class = UserSerializer

    def get_object(self):
        return self.request.user


class EnsureProfileMixin:
    def ensure_profile(self, user):
        WorkerProfile.objects.get_or_create(
            user=user,
            defaults={"city_zone": f"{user.city} {user.zone}".strip()},
        )


class CustomTokenView(TokenObtainPairView):
    def post(self, request, *args, **kwargs):
        resp = super().post(request, *args, **kwargs)
        if resp.status_code == 200 and request.data.get("username"):
            try:
                u = User.objects.get(username=request.data["username"])
                data = dict(resp.data)
                data["user"] = UserSerializer(u).data
                return Response(data, status=status.HTTP_200_OK)
            except User.DoesNotExist:
                pass
        return resp
