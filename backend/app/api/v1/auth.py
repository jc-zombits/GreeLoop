from fastapi import APIRouter, Depends, HTTPException, status, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy import select
from typing import Optional
from datetime import datetime, timedelta, timezone
from urllib.parse import urlencode
import traceback
from uuid import UUID
import logging

from app.core.database import get_db
from app.core.security import (
    verify_password,
    create_access_token,
    create_refresh_token,
    verify_token,
    get_password_hash,
    create_password_reset_token,
    create_email_verification_token,
)
from app.utils.email import send_email
from app.core.dependencies import get_current_user, get_optional_current_user
from app.core.config import settings
from app.models.admin_user import AdminUser
from app.models.user import User
from app.models.user_session import UserSession
from app.schemas.auth import (
    LoginRequest,
    RegisterRequest,
    TokenResponse,
    RefreshTokenRequest,
    LogoutRequest,
    EmailVerificationRequest,
    EmailVerificationConfirm,
    PasswordResetRequest,
    PasswordResetConfirm,
    PasswordChangeRequest,
    AuthSuccessResponse,
    AuthErrorResponse,
    UsernameAvailabilityCheck,
    EmailAvailabilityCheck,
    AvailabilityResponse,
    AuthStatusResponse,
    ActiveSessionsResponse,
    RevokeSessionRequest
)
from app.schemas.user import UserResponse

router = APIRouter()
security = HTTPBearer(auto_error=False)


def get_client_info(request: Request) -> dict:
    """Extraer información del cliente para sesiones"""
    return {
        "user_agent": request.headers.get("user-agent", "Unknown"),
        "ip_address": request.client.host if request.client else "Unknown",
        "device_info": request.headers.get("x-device-info", "Unknown")
    }


@router.post("/register", response_model=AuthSuccessResponse)
async def register(
    user_data: RegisterRequest,
    request: Request,
    db: AsyncSession = Depends(get_db)
):
    """Registrar un nuevo usuario"""
    logger = logging.getLogger(__name__)
    
    try:
        # Verificar si el email ya existe
        existing_user_stmt = select(User).where(User.email == user_data.email)
        result = await db.execute(existing_user_stmt)
        existing_user = result.scalar_one_or_none()
        if existing_user:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="El email ya está registrado"
            )
        
        # Verificar si el username ya existe
        existing_username_stmt = select(User).where(User.username == user_data.username)
        result = await db.execute(existing_username_stmt)
        existing_username = result.scalar_one_or_none()
        if existing_username:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="El nombre de usuario ya está en uso"
            )
        
        # Crear nuevo usuario
        hashed_password = get_password_hash(user_data.password)
        new_user = User(
            email=user_data.email,
            username=user_data.username,
            hashed_password=hashed_password,
            first_name=user_data.first_name,
            last_name=user_data.last_name,
            phone=user_data.phone,
            city=user_data.city,
            state=user_data.state,
            country=user_data.country,
            is_active=True,
            email_verified=False  # Requerirá verificación
        )
        
        db.add(new_user)
        await db.commit()
        await db.refresh(new_user)
        
        # Crear tokens
        access_token = create_access_token(data={"sub": str(new_user.id)})
        refresh_token = create_refresh_token(data={"sub": str(new_user.id)})
        
        # Crear sesión
        client_info = get_client_info(request)
        session = UserSession.create_session(
            user_id=new_user.id,
            access_token=access_token,
            refresh_token=refresh_token,
            user_agent=client_info["user_agent"],
            ip_address=client_info["ip_address"]
        )
        
        db.add(session)
        await db.commit()
        await db.refresh(session)
        
        # Preparar respuesta
        user_dict = {
            "id": str(new_user.id),
            "email": new_user.email,
            "username": new_user.username,
            "first_name": new_user.first_name,
            "last_name": new_user.last_name,
            "phone": new_user.phone,
            "city": new_user.city,
            "country": new_user.country,
            "is_active": new_user.is_active,
            "email_verified": new_user.email_verified,
            "created_at": new_user.created_at.isoformat()
        }
        
        tokens = {
            "access_token": access_token,
            "refresh_token": refresh_token,
            "token_type": "bearer",
            "expires_in": 3600,
            "user": user_dict
        }
        
        # Preparar información de sesión
        session_info = {
            "id": session.id,
            "device_name": session.device_name or "Unknown Device",
            "location": session.location_display or "Unknown Location",
            "ip_address": session.ip_address,
            "is_current": True,
            "created_at": session.created_at,
            "last_activity": session.last_activity,
            "expires_at": session.expires_at,
            "is_expired": session.is_expired,
            "time_until_expiry_hours": session.time_until_expiry_hours
        }
        
        return {
            "message": "Usuario registrado exitosamente",
            "user": user_dict,
            "tokens": tokens,
            "session_info": session_info
        }
    
    except HTTPException:
        raise
    except Exception as e:
        logger.error(f"Error en registro de usuario: {str(e)}")
        logger.error(f"Traceback: {traceback.format_exc()}")
        await db.rollback()
        raise HTTPException(
            status_code=500,
            detail=f"Error interno del servidor: {str(e)}"
        )


@router.post("/login", response_model=AuthSuccessResponse)
async def login(
    login_data: LoginRequest,
    request: Request,
    db: AsyncSession = Depends(get_db)
):
    """Iniciar sesión"""
    
    # Buscar usuario por email
    user_stmt = select(User).where(User.email == login_data.email)
    result = await db.execute(user_stmt)
    user = result.scalar_one_or_none()
    if not user or not verify_password(login_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Credenciales incorrectas"
        )
    
    if not user.is_active:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Cuenta desactivada"
        )
    
    # Crear tokens
    access_token = create_access_token(data={"sub": str(user.id)})
    refresh_token = create_refresh_token(data={"sub": str(user.id)})
    
    # Crear sesión
    client_info = get_client_info(request)
    session = UserSession.create_session(
        user_id=user.id,
        access_token=access_token,
        refresh_token=refresh_token,
        user_agent=client_info["user_agent"],
        ip_address=client_info["ip_address"]
    )
    
    # Agregar sesión a la base de datos
    db.add(session)
    await db.commit()
    await db.refresh(session)
    
    # Preparar respuesta
    user_dict = {
        "id": str(user.id),
        "email": user.email,
        "username": user.username,
        "first_name": user.first_name,
        "last_name": user.last_name,
        "is_active": user.is_active,
        "email_verified": user.email_verified
    }
    
    tokens = TokenResponse(
        access_token=access_token,
        refresh_token=refresh_token,
        expires_in=3600,  # 1 hora
        user=user_dict
    )
    
    session_info = session.to_dict()
    
    return AuthSuccessResponse(
        message="Inicio de sesión exitoso",
        user=user_dict,
        tokens=tokens,
        session_info=session_info
    )


@router.post("/refresh", response_model=TokenResponse)
async def refresh_token(
    refresh_data: RefreshTokenRequest,
    request: Request,
    db: AsyncSession = Depends(get_db)
):
    """Renovar token de acceso"""
    
    try:
        # Verificar refresh token
        payload = verify_token(refresh_data.refresh_token, "refresh")
        user_id = payload.get("sub") if payload else None
        
        if not user_id:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Token inválido"
            )
        
        # Buscar sesión activa
        session = await UserSession.find_by_refresh_token(db, refresh_data.refresh_token)
        if not session or not session.is_valid:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Sesión inválida o expirada"
            )
        
        # Buscar usuario
        user = (await db.execute(select(User).where(User.id == UUID(user_id)))).scalar_one_or_none()
        if not user or not user.is_active:
            raise HTTPException(
                status_code=status.HTTP_401_UNAUTHORIZED,
                detail="Usuario no encontrado o inactivo"
            )
        
        # Crear nuevos tokens
        new_access_token = create_access_token(data={"sub": str(user.id)})
        new_refresh_token = create_refresh_token(data={"sub": str(user.id)})
        
        # Actualizar sesión
        session.access_token = new_access_token
        session.refresh_token = new_refresh_token
        session.update_activity()
        await db.commit()
        
        user_dict = {
            "id": str(user.id),
            "email": user.email,
            "username": user.username,
            "first_name": user.first_name,
            "last_name": user.last_name,
            "is_active": user.is_active,
            "email_verified": user.email_verified
        }
        
        return TokenResponse(
            access_token=new_access_token,
            refresh_token=new_refresh_token,
            expires_in=3600,
            user=user_dict
        )
        
    except HTTPException:
        raise
    except Exception:
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Token inválido"
        )


@router.post("/logout")
async def logout(
    logout_data: LogoutRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Cerrar sesión"""
    
    if logout_data.logout_all_devices:
        # Revocar todas las sesiones del usuario
        await UserSession.revoke_all_user_sessions(db, current_user.id)
        await db.commit()
    else:
        # Revocar solo la sesión actual
        if logout_data.refresh_token:
            session = await UserSession.find_by_refresh_token(db, logout_data.refresh_token)
            if session and session.user_id == current_user.id:
                session.revoke()
                await db.commit()
    
    return {"message": "Sesión cerrada exitosamente"}


@router.get("/me", response_model=UserResponse)
async def get_current_user_info(
    current_user: User = Depends(get_current_user)
):
    """Obtener información del usuario actual"""
    # Calcular flag de administrador
    admin_emails = set(email.strip().lower() for email in settings.ADMIN_EMAILS)
    is_admin = False
    try:
        if current_user.email and current_user.email.lower() in admin_emails:
            is_admin = True
    except Exception:
        pass

    # Verificar admin adicional por tabla AdminUser
    try:
        from sqlalchemy import select
        # Nota: no tenemos sesión aquí, pero el objeto current_user se devolverá con is_admin
        # Para evitar consultas aquí, se puede calcular en dependencia; aquí hacemos una comprobación simple usando relación
        # Si la relación existe cargada por lazy, intentamos usarla
        if hasattr(current_user, "admin_role") and current_user.admin_role:
            is_admin = True
    except Exception:
        pass

    # Mapear a dict para sobrescribir is_admin si Pydantic no lo toma automáticamente
    user_dict = {
        "id": str(current_user.id),
        "email": current_user.email,
        "username": current_user.username,
        "first_name": current_user.first_name,
        "last_name": current_user.last_name,
        "full_name": current_user.full_name,
        "phone": current_user.phone,
        "bio": current_user.bio,
        "avatar_url": current_user.avatar_url,
        "city": current_user.city,
        "state": current_user.state,
        "country": current_user.country,
        "is_active": current_user.is_active,
        "email_verified": current_user.email_verified,
        "phone_verified": current_user.phone_verified,
        "reputation_score": current_user.reputation_score,
        "total_exchanges": current_user.total_exchanges,
        "successful_exchanges": current_user.successful_exchanges,
        "success_rate": current_user.success_rate,
        "reward_points": current_user.reward_points,
        "reward_tier": current_user.reward_tier,
        "created_at": current_user.created_at,
        "last_login": current_user.last_login,
        "is_admin": is_admin,
    }

    return user_dict


@router.get("/status", response_model=AuthStatusResponse)
async def auth_status(
    current_user: Optional[User] = Depends(get_optional_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Verificar estado de autenticación"""
    
    if not current_user:
        return AuthStatusResponse(
            authenticated=False,
            requires_email_verification=False,
            requires_two_factor=False
        )
    
    return AuthStatusResponse(
        authenticated=True,
        user_id=current_user.id,
        expires_at=datetime.now(timezone.utc) + timedelta(hours=1),  # Aproximado
        requires_email_verification=not current_user.email_verified,
        requires_two_factor=False  # Por implementar
    )


@router.post("/check-username", response_model=AvailabilityResponse)
async def check_username_availability(
    username_check: UsernameAvailabilityCheck,
    db: AsyncSession = Depends(get_db)
):
    """Verificar disponibilidad de nombre de usuario"""
    
    existing_user = (await db.execute(
        select(User).where(User.username == username_check.username)
    )).scalar_one_or_none()
    
    if existing_user:
        return AvailabilityResponse(
            available=False,
            message="El nombre de usuario ya está en uso"
        )
    
    return AvailabilityResponse(
        available=True,
        message="Nombre de usuario disponible"
    )


@router.post("/check-email", response_model=AvailabilityResponse)
async def check_email_availability(
    email_check: EmailAvailabilityCheck,
    db: AsyncSession = Depends(get_db)
):
    """Verificar disponibilidad de email"""
    
    existing_user = (await db.execute(
        select(User).where(User.email == email_check.email)
    )).scalar_one_or_none()
    
    if existing_user:
        return AvailabilityResponse(
            available=False,
            message="El email ya está registrado"
        )
    
    return AvailabilityResponse(
        available=True,
        message="Email disponible"
    )


@router.get("/sessions", response_model=ActiveSessionsResponse)
async def get_active_sessions(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Obtener sesiones activas del usuario"""
    
    sessions = await UserSession.get_user_active_sessions(db, current_user.id)
    
    session_info_list = [session.to_dict() for session in sessions]
    
    return ActiveSessionsResponse(
        sessions=session_info_list,
        total_sessions=len(sessions),
        current_session_id=sessions[0].id if sessions else None
    )


@router.post("/revoke-session")
async def revoke_session(
    revoke_data: RevokeSessionRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Revocar una sesión específica"""
    
    session = (await db.execute(
        select(UserSession).where(
            UserSession.id == revoke_data.session_id,
            UserSession.user_id == current_user.id
        )
    )).scalar_one_or_none()
    
    if not session:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Sesión no encontrada"
        )
    
    session.revoke()
    await db.commit()
    
    return {"message": "Sesión revocada exitosamente"}


@router.post("/change-password")
async def change_password(
    password_data: PasswordChangeRequest,
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Cambiar contraseña del usuario autenticado"""
    
    # Verificar contraseña actual
    if not verify_password(password_data.current_password, current_user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Contraseña actual incorrecta"
        )
    
    # Actualizar contraseña
    current_user.hashed_password = get_password_hash(password_data.new_password)
    current_user.updated_at = datetime.now(timezone.utc)
    
    # Revocar todas las sesiones excepto la actual
    await UserSession.revoke_all_user_sessions(db, current_user.id)
    
    await db.commit()
    
    return {"message": "Contraseña cambiada exitosamente"}


# Endpoints para verificación de email y recuperación de contraseña
# (Implementación básica - requiere servicio de email)

@router.post("/request-email-verification")
async def request_email_verification(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Solicitar verificación de email"""
    
    if current_user.email_verified:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="El email ya está verificado"
        )
    
    token = create_email_verification_token(current_user.email)
    query = urlencode({"token": token, "email": current_user.email})
    verify_url = f"{settings.FRONTEND_URL}/auth/verify-email?{query}"
    send_email(
        current_user.email,
        "Verifica tu email en GreenLoop",
        f"<p>Confirma tu email haciendo clic aquí:</p><p><a href='{verify_url}'>Verificar email</a></p>",
        f"Confirma tu email abriendo este enlace: {verify_url}",
    )
    
    return {"message": "Email de verificación enviado"}


@router.post("/verify-email")
async def verify_email(
    verification_data: EmailVerificationConfirm,
    db: AsyncSession = Depends(get_db)
):
    """Verificar email con token"""
    
    payload = verify_token(verification_data.token, token_type="email_verification")
    if not payload or payload.get("email") != verification_data.email:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Token inválido o expirado")

    user = (await db.execute(
        select(User).where(User.email == verification_data.email)
    )).scalar_one_or_none()
    if not user:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Usuario no encontrado"
        )
    
    user.email_verified = True
    user.updated_at = datetime.now(timezone.utc)
    await db.commit()
    
    return {"message": "Email verificado exitosamente"}


@router.post("/request-password-reset")
async def request_password_reset(
    reset_data: PasswordResetRequest,
    db: AsyncSession = Depends(get_db)
):
    """Solicitar restablecimiento de contraseña"""
    
    user = (await db.execute(
        select(User).where(User.email == reset_data.email)
    )).scalar_one_or_none()
    token = create_password_reset_token(reset_data.email)
    query = urlencode({"token": token, "email": reset_data.email})
    reset_url = f"{settings.FRONTEND_URL}/auth/reset-password?{query}"
    subject = "Recupera tu contraseña en GreenLoop"
    html_body = f"<p>Para restablecer tu contraseña, haz clic en el siguiente enlace:</p><p><a href='{reset_url}'>Restablecer contraseña</a></p><p>Si no solicitaste este cambio, ignora este mensaje.</p>"
    text_body = f"Para restablecer tu contraseña, abre este enlace: {reset_url}"
    try:
        if user:
            send_email(reset_data.email, subject, html_body, text_body)
    except Exception:
        pass
    return {"message": "Si el email existe, se enviará un enlace de restablecimiento"}


@router.post("/reset-password")
async def reset_password(
    reset_data: PasswordResetConfirm,
    db: AsyncSession = Depends(get_db)
):
    """Restablecer contraseña con token"""
    
    payload = verify_token(reset_data.token, token_type="password_reset")
    if not payload or payload.get("email") != reset_data.email:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="Token inválido")
    user = (await db.execute(
        select(User).where(User.email == reset_data.email)
    )).scalar_one_or_none()
    if not user:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail="Usuario no encontrado")
    user.hashed_password = get_password_hash(reset_data.new_password)
    user.updated_at = datetime.now(timezone.utc)
    await UserSession.revoke_all_user_sessions(db, user.id)
    await db.commit()
    return {"message": "Contraseña restablecida exitosamente"}
